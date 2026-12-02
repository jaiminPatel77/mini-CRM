using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using MiniCRM.Application.Common.Exceptions;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class MessageService : IMessageService
{
    /// <summary>WhatsApp Cloud API text body limit.</summary>
    public const int MaxOutboundLength = 4096;

    private readonly MiniCrmDbContext _db;
    private readonly ITenantContext? _tenantContext;
    private readonly ILeadActivityService? _activityService;
    private readonly ICrmNotificationService? _notificationService;
    private readonly IWhatsAppMessageSender? _sender;
    private readonly IWhatsAppTokenProtector? _tokenProtector;
    private readonly ILogger<MessageService> _logger;

    /// <summary>Read-only usage (message history).</summary>
    public MessageService(MiniCrmDbContext db)
    {
        _db = db;
        _logger = NullLogger<MessageService>.Instance;
    }

    public MessageService(
        MiniCrmDbContext db,
        ITenantContext tenantContext,
        ILeadActivityService activityService,
        ICrmNotificationService notificationService,
        IWhatsAppMessageSender sender,
        IWhatsAppTokenProtector tokenProtector,
        ILogger<MessageService> logger)
    {
        _db = db;
        _tenantContext = tenantContext;
        _activityService = activityService;
        _notificationService = notificationService;
        _sender = sender;
        _tokenProtector = tokenProtector;
        _logger = logger;
    }

    public async Task<IReadOnlyList<MessageDto>> GetMessagesByLeadIdAsync(
        Guid leadId,
        int limit = 50,
        CancellationToken ct = default)
    {
        var messages = await _db.Messages
            .AsNoTracking()
            .Where(m => m.LeadId == leadId)
            // Take the most recent N messages, then present them oldest-first for the conversation view.
            // (Ordering ascending before Take would return the OLDEST N and hide every newer message.)
            .OrderByDescending(m => m.ReceivedAt)
            .Take(limit)
            .ToListAsync(ct);

        messages.Reverse();

        return messages.Select(ToDto).ToList();
    }

    public async Task<MessageDto> SendWhatsAppReplyAsync(
        Guid leadId,
        string body,
        Guid actorUserId,
        CancellationToken ct = default)
    {
        if (_tenantContext == null || _activityService == null || _notificationService == null ||
            _sender == null || _tokenProtector == null)
        {
            throw new InvalidOperationException("MessageService was constructed without outbound messaging dependencies.");
        }

        if (!_tenantContext.HasTenant)
        {
            throw new InvalidOperationException("Operation requires an active tenant context.");
        }

        var text = body?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            throw new ArgumentException("Message text is required.", nameof(body));
        }

        if (text.Length > MaxOutboundLength)
        {
            throw new ArgumentException($"WhatsApp messages cannot exceed {MaxOutboundLength} characters.", nameof(body));
        }

        // Tenant + Employee-assignment query filters apply: an Employee can only reply on their own leads.
        var lead = await _db.Leads.FirstOrDefaultAsync(l => l.LeadId == leadId, ct)
            ?? throw new KeyNotFoundException($"Lead with ID '{leadId}' was not found.");

        var recipient = ResolveRecipient(lead)
            ?? throw new InvalidOperationException("This lead has no WhatsApp number or phone number to reply to.");

        // Prefer the account the conversation came in on; otherwise any active account of the company.
        WhatsAppAccount? account = null;
        if (lead.WhatsAppAccountId.HasValue)
        {
            account = await _db.WhatsAppAccounts.FirstOrDefaultAsync(a =>
                a.WhatsAppAccountId == lead.WhatsAppAccountId.Value && a.Status == WhatsAppAccountStatus.Active, ct);
        }

        account ??= await _db.WhatsAppAccounts
            .Where(a => a.Status == WhatsAppAccountStatus.Active && a.AccessTokenEncrypted != null)
            .OrderBy(a => a.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (account == null)
        {
            throw new InvalidOperationException("No active WhatsApp account is connected. A Company Admin can add one under Settings → WhatsApp.");
        }

        var accessToken = _tokenProtector.Unprotect(account.AccessTokenEncrypted);
        if (string.IsNullOrWhiteSpace(accessToken))
        {
            throw new InvalidOperationException(
                $"The WhatsApp account '{account.DisplayName}' has no usable access token. A Company Admin must update it under Settings → WhatsApp.");
        }

        var result = await _sender.SendTextAsync(account.PhoneNumberId, accessToken, recipient, text, ct);
        if (!result.Success)
        {
            throw new WhatsAppSendException(result.Error ?? "WhatsApp rejected the message.", result.StatusCode);
        }

        // Upgrade legacy plaintext tokens to encrypted storage now that we know the token works.
        if (!_tokenProtector.IsProtected(account.AccessTokenEncrypted))
        {
            account.AccessTokenEncrypted = _tokenProtector.Protect(accessToken);
        }

        var now = DateTime.UtcNow;
        var message = new Message
        {
            MessageId = Guid.NewGuid(),
            CompanyId = lead.CompanyId,
            LeadId = lead.LeadId,
            WhatsAppAccountId = account.WhatsAppAccountId,
            WhatsAppMessageId = result.WhatsAppMessageId,
            MessageContent = text,
            MessageType = MessageType.Text,
            Direction = MessageDirection.Outbound,
            ReceivedAt = now,
            CreatedAt = now
        };
        _db.Messages.Add(message);

        lead.LastMessage = text.Length > 2000 ? text[..2000] : text;
        lead.LastMessageAt = now;
        lead.WhatsAppAccountId ??= account.WhatsAppAccountId;

        await _activityService.LogActivityAsync(
            lead.LeadId,
            ActivityActionType.WhatsAppMessageSent,
            oldValue: null,
            newValue: text.Length > 100 ? text[..100] + "..." : text,
            actorUserId: actorUserId,
            metadataJson: JsonSerializer.Serialize(new { WhatsAppMessageId = result.WhatsAppMessageId, To = recipient }),
            ct: ct);

        // The message is already delivered to Meta at this point; a local save failure must be visible in logs.
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "WhatsApp message {WhatsAppMessageId} was sent for lead {LeadId} but could not be saved locally.",
                result.WhatsAppMessageId, lead.LeadId);
            throw;
        }

        var dto = ToDto(message);
        await _notificationService.PublishMessageReceivedAsync(lead.CompanyId, dto, ct);

        var latest = await _activityService.GetActivitiesByLeadIdAsync(lead.LeadId, 1, ct);
        if (latest.Count > 0)
        {
            await _notificationService.PublishLeadActivityAddedAsync(lead.CompanyId, latest[0], ct);
        }

        return dto;
    }

    /// <summary>WhatsApp "to" must be the international number as digits only.</summary>
    internal static string? ResolveRecipient(Lead lead)
    {
        var candidate = !string.IsNullOrWhiteSpace(lead.WhatsAppUserId) ? lead.WhatsAppUserId : lead.PhoneNumber;
        if (string.IsNullOrWhiteSpace(candidate))
        {
            return null;
        }

        var digits = new string(candidate.Where(char.IsAsciiDigit).ToArray());
        return digits.Length >= 7 ? digits : null;
    }

    private static MessageDto ToDto(Message m) => new(
        MessageId: m.MessageId,
        CompanyId: m.CompanyId,
        LeadId: m.LeadId,
        WhatsAppAccountId: m.WhatsAppAccountId,
        WhatsAppMessageId: m.WhatsAppMessageId,
        MessageContent: m.MessageContent,
        MessageType: m.MessageType,
        Direction: m.Direction,
        MediaId: m.MediaId,
        ReceivedAt: m.ReceivedAt,
        CreatedAt: m.CreatedAt
    );
}
