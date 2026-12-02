using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class WhatsAppInboxProcessor : IWhatsAppInboxProcessor
{
    private readonly MiniCrmDbContext _db;
    private readonly ICrmNotificationService _notificationService;
    private readonly ILogger<WhatsAppInboxProcessor> _logger;

    public WhatsAppInboxProcessor(
        MiniCrmDbContext db,
        ICrmNotificationService notificationService,
        ILogger<WhatsAppInboxProcessor> logger)
    {
        _db = db;
        _notificationService = notificationService;
        _logger = logger;
    }

    /// <summary>
    /// An item left in Processing longer than this (e.g. the API restarted mid-item) is picked up again.
    /// Re-processing is safe because messages are de-duplicated by (CompanyId, WhatsAppMessageId).
    /// </summary>
    public static readonly TimeSpan StaleProcessingLease = TimeSpan.FromMinutes(5);

    public async Task<int> ProcessPendingInboxItemsAsync(CancellationToken ct = default)
    {
        var staleBefore = DateTime.UtcNow - StaleProcessingLease;
        var pendingIds = await _db.WhatsAppInbox
            .Where(i => i.Status == WhatsAppInboxStatus.Pending ||
                        (i.Status == WhatsAppInboxStatus.Processing &&
                         (i.UpdatedAt ?? i.CreatedAt) < staleBefore))
            .OrderBy(i => i.ReceivedAtUtc)
            .Take(50)
            .Select(i => i.InboxId)
            .ToListAsync(ct);

        int processedCount = 0;
        foreach (var id in pendingIds)
        {
            if (ct.IsCancellationRequested) break;
            var success = await ProcessInboxItemAsync(id, ct);
            if (success) processedCount++;
        }

        return processedCount;
    }

    public async Task<bool> ProcessInboxItemAsync(Guid inboxId, CancellationToken ct = default)
    {
        var item = await _db.WhatsAppInbox.FirstOrDefaultAsync(i => i.InboxId == inboxId, ct);
        // Processed and Failed are terminal. A Failed item (retries exhausted or unroutable) is only
        // re-run after an operator deliberately resets it to Pending.
        if (item == null || item.Status is WhatsAppInboxStatus.Processed or WhatsAppInboxStatus.Failed)
        {
            return false;
        }

        item.Status = WhatsAppInboxStatus.Processing;
        await _db.SaveChangesAsync(ct);

        try
        {
            var payload = JsonSerializer.Deserialize<WhatsAppWebhookPayload>(item.PayloadJson, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (payload?.Entry == null || payload.Entry.Count == 0)
            {
                item.Status = WhatsAppInboxStatus.Processed;
                item.ProcessedAtUtc = DateTime.UtcNow;
                await _db.SaveChangesAsync(ct);
                return true;
            }

            var routedChanges = 0;
            var unroutable = new List<string>();

            foreach (var entry in payload.Entry)
            {
                if (entry.Changes == null) continue;

                foreach (var change in entry.Changes)
                {
                    if (change.Value == null) continue;

                    var metadata = change.Value.Metadata;
                    var phoneNumberId = metadata?.PhoneNumberId;

                    if (string.IsNullOrWhiteSpace(phoneNumberId))
                    {
                        _logger.LogWarning("Inbox item {InboxId}: change has no phoneNumberId in metadata.", inboxId);
                        continue;
                    }

                    // Resolve account and company
                    var account = await _db.WhatsAppAccounts
                        .IgnoreQueryFilters()
                        .FirstOrDefaultAsync(a => a.PhoneNumberId == phoneNumberId, ct);

                    if (account == null)
                    {
                        // Never guess a tenant: skip this change, keep processing the others in the payload.
                        unroutable.Add($"Unknown WhatsApp account with PhoneNumberId '{phoneNumberId}'");
                        _logger.LogWarning("Inbox item {InboxId}: PhoneNumberId '{PhoneNumberId}' is not mapped to any company.", inboxId, phoneNumberId);
                        continue;
                    }

                    if (account.Status != WhatsAppAccountStatus.Active)
                    {
                        unroutable.Add($"WhatsApp account with PhoneNumberId '{phoneNumberId}' is {account.Status}");
                        _logger.LogWarning("Inbox item {InboxId}: PhoneNumberId '{PhoneNumberId}' belongs to a {Status} account; change skipped.",
                            inboxId, phoneNumberId, account.Status);
                        continue;
                    }

                    routedChanges++;
                    var companyId = account.CompanyId;

                    // Build contacts map: WaId -> Profile Name
                    var contactsMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                    if (change.Value.Contacts != null)
                    {
                        foreach (var contact in change.Value.Contacts)
                        {
                            if (!string.IsNullOrWhiteSpace(contact.WaId) && !string.IsNullOrWhiteSpace(contact.Profile?.Name))
                            {
                                contactsMap[contact.WaId] = contact.Profile.Name;
                            }
                        }
                    }

                    // Process incoming messages
                    if (change.Value.Messages != null && change.Value.Messages.Count > 0)
                    {
                        foreach (var msg in change.Value.Messages)
                        {
                            await ProcessIncomingMessageAsync(companyId, account, contactsMap, msg, ct);
                        }
                    }
                }
            }

            if (routedChanges == 0 && unroutable.Count > 0)
            {
                // Nothing in the payload could be routed: keep it as Failed for operator review/replay.
                item.Status = WhatsAppInboxStatus.Failed;
                item.ErrorMessage = Truncate(string.Join("; ", unroutable) + ". Webhook flagged without misrouting.");
                item.ProcessedAtUtc = DateTime.UtcNow;
                await _db.SaveChangesAsync(ct);
                return false;
            }

            item.Status = WhatsAppInboxStatus.Processed;
            item.ErrorMessage = unroutable.Count > 0 ? Truncate("Partially routed: " + string.Join("; ", unroutable)) : null;
            item.ProcessedAtUtc = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);
            return true;
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            _logger.LogError(ex, "Failed to process inbox item {InboxId}.", inboxId);

            // The failed SaveChanges leaves its Added/Modified entities (lead, message, activities) in the
            // change tracker. Saving the retry bookkeeping without clearing them would re-attempt the same
            // failing insert, throw again, and strand the item in "Processing" forever.
            _db.ChangeTracker.Clear();

            var failedItem = await _db.WhatsAppInbox.FirstOrDefaultAsync(i => i.InboxId == inboxId, ct);
            if (failedItem != null)
            {
                failedItem.RetryCount++;
                failedItem.Status = failedItem.RetryCount >= 3 ? WhatsAppInboxStatus.Failed : WhatsAppInboxStatus.Pending;
                var message = ex.GetBaseException().Message;
                failedItem.ErrorMessage = message.Length > 1900 ? message[..1900] : message;
                await _db.SaveChangesAsync(ct);
            }

            return false;
        }
    }

    private async Task ProcessIncomingMessageAsync(
        Guid companyId,
        WhatsAppAccount account,
        Dictionary<string, string> contactsMap,
        WhatsAppWebhookMessage msg,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(msg.Id) || string.IsNullOrWhiteSpace(msg.From))
        {
            _logger.LogWarning("Skipping message with missing Id or From.");
            return;
        }

        // Deduplication: check if message already ingested for this company
        var duplicate = await _db.Messages
            .IgnoreQueryFilters()
            .AnyAsync(m => m.CompanyId == companyId && m.WhatsAppMessageId == msg.Id, ct);

        if (duplicate)
        {
            _logger.LogInformation("Skipping duplicate message {WhatsAppMessageId} for company {CompanyId}.", msg.Id, companyId);
            return;
        }

        // Parse content, type, and mediaId
        var (content, messageType, mediaId) = ExtractMessageContent(msg);

        // Parse timestamp
        var messageTimeUtc = DateTime.UtcNow;
        if (long.TryParse(msg.Timestamp, out var unixSeconds))
        {
            messageTimeUtc = DateTimeOffset.FromUnixTimeSeconds(unixSeconds).UtcDateTime;
        }

        var senderPhone = msg.From.Trim();
        var senderName = contactsMap.GetValueOrDefault(senderPhone) ?? senderPhone;

        // Find or create lead
        // WhatsApp "from" is digits only (e.g. 919876543210); manually created leads are often saved as "+919876543210".
        var senderPhoneE164 = "+" + senderPhone;
        var lead = await _db.Leads
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(l => l.CompanyId == companyId &&
                (l.WhatsAppUserId == senderPhone || l.PhoneNumber == senderPhone || l.PhoneNumber == senderPhoneE164), ct);

        bool isNewLead = false;
        LeadActivity? creationActivity = null;

        if (lead == null)
        {
            isNewLead = true;
            lead = new Lead
            {
                LeadId = Guid.NewGuid(),
                CompanyId = companyId,
                WhatsAppAccountId = account.WhatsAppAccountId,
                CustomerName = !string.IsNullOrWhiteSpace(senderName) ? senderName : senderPhone,
                PhoneNumber = senderPhone,
                WhatsAppUserId = senderPhone,
                Status = LeadStatus.New,
                Source = LeadSource.WhatsApp,
                FirstMessage = content,
                LastMessage = content,
                LastMessageAt = messageTimeUtc,
                Version = 1,
                CreatedAt = messageTimeUtc,
                UpdatedAt = messageTimeUtc
            };

            _db.Leads.Add(lead);

            creationActivity = new LeadActivity
            {
                ActivityId = Guid.NewGuid(),
                CompanyId = companyId,
                LeadId = lead.LeadId,
                ActorUserId = null,
                ActionType = ActivityActionType.LeadCreated,
                NewValue = "New",
                MetadataJson = JsonSerializer.Serialize(new { Source = "WhatsApp", SenderPhone = senderPhone }),
                CreatedAt = messageTimeUtc
            };
            _db.LeadActivities.Add(creationActivity);
        }
        else
        {
            // Existing lead: update LastMessage fields without touching user-chosen status
            lead.WhatsAppUserId ??= senderPhone;
            lead.WhatsAppAccountId ??= account.WhatsAppAccountId;
            lead.LastMessage = content;
            if (lead.LastMessageAt == null || messageTimeUtc >= lead.LastMessageAt.Value)
            {
                lead.LastMessageAt = messageTimeUtc;
            }
            lead.UpdatedAt = DateTime.UtcNow;
        }

        // Create Message
        var messageEntity = new Message
        {
            MessageId = Guid.NewGuid(),
            CompanyId = companyId,
            LeadId = lead.LeadId,
            WhatsAppAccountId = account.WhatsAppAccountId,
            WhatsAppMessageId = msg.Id,
            MessageContent = content,
            MessageType = messageType,
            Direction = MessageDirection.Inbound,
            MediaId = mediaId,
            ReceivedAt = messageTimeUtc,
            CreatedAt = DateTime.UtcNow
        };
        _db.Messages.Add(messageEntity);

        // Create Message Received Activity
        var messageActivity = new LeadActivity
        {
            ActivityId = Guid.NewGuid(),
            CompanyId = companyId,
            LeadId = lead.LeadId,
            ActorUserId = null,
            ActionType = ActivityActionType.WhatsAppMessageReceived,
            NewValue = content.Length > 100 ? content[..100] + "..." : content,
            MetadataJson = JsonSerializer.Serialize(new { WhatsAppMessageId = msg.Id, MessageType = messageType.ToString() }),
            CreatedAt = messageTimeUtc
        };
        _db.LeadActivities.Add(messageActivity);

        await _db.SaveChangesAsync(ct);

        // Post-commit SignalR Broadcasts
        try
        {
            var messageDto = new MessageDto(
                messageEntity.MessageId,
                messageEntity.CompanyId,
                messageEntity.LeadId,
                messageEntity.WhatsAppAccountId,
                messageEntity.WhatsAppMessageId,
                messageEntity.MessageContent,
                messageEntity.MessageType,
                messageEntity.Direction,
                messageEntity.MediaId,
                messageEntity.ReceivedAt,
                messageEntity.CreatedAt
            );

            await _notificationService.PublishMessageReceivedAsync(companyId, messageDto, ct);

            if (isNewLead)
            {
                var leadDto = new LeadDto(
                    lead.LeadId,
                    lead.CompanyId,
                    lead.CustomerName,
                    lead.PhoneNumber,
                    lead.WhatsAppUserId,
                    lead.Status,
                    lead.Source,
                    lead.AssignedToUserId,
                    null,
                    lead.FirstMessage,
                    lead.LastMessage,
                    lead.LastMessageAt,
                    lead.Version,
                    lead.CreatedAt,
                    lead.UpdatedAt
                );
                await _notificationService.PublishLeadCreatedAsync(companyId, leadDto, ct);

                if (creationActivity != null)
                {
                    var creationActivityDto = new LeadActivityDto(
                        creationActivity.ActivityId,
                        creationActivity.CompanyId,
                        creationActivity.LeadId,
                        creationActivity.ActorUserId,
                        "System",
                        creationActivity.ActionType,
                        creationActivity.OldValue,
                        creationActivity.NewValue,
                        creationActivity.MetadataJson,
                        creationActivity.CreatedAt
                    );
                    await _notificationService.PublishLeadActivityAddedAsync(companyId, creationActivityDto, ct);
                }
            }

            var msgActivityDto = new LeadActivityDto(
                messageActivity.ActivityId,
                messageActivity.CompanyId,
                messageActivity.LeadId,
                messageActivity.ActorUserId,
                "System",
                messageActivity.ActionType,
                messageActivity.OldValue,
                messageActivity.NewValue,
                messageActivity.MetadataJson,
                messageActivity.CreatedAt
            );
            await _notificationService.PublishLeadActivityAddedAsync(companyId, msgActivityDto, ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to publish SignalR notifications for message {MessageId}.", messageEntity.MessageId);
        }
    }

    private static string Truncate(string value) => value.Length > 1900 ? value[..1900] : value;

    private static (string Content, MessageType Type, string? MediaId) ExtractMessageContent(WhatsAppWebhookMessage msg)
    {
        var rawType = msg.Type?.ToLowerInvariant();
        return rawType switch
        {
            "text" => (msg.Text?.Body ?? string.Empty, MessageType.Text, null),
            "image" => (!string.IsNullOrWhiteSpace(msg.Image?.Caption) ? msg.Image.Caption : "[Image]", MessageType.Image, msg.Image?.Id),
            "document" => (!string.IsNullOrWhiteSpace(msg.Document?.Filename) ? msg.Document.Filename : "[Document]", MessageType.Document, msg.Document?.Id),
            "audio" => ("[Audio]", MessageType.Audio, msg.Audio?.Id),
            "video" => (!string.IsNullOrWhiteSpace(msg.Video?.Caption) ? msg.Video.Caption : "[Video]", MessageType.Video, msg.Video?.Id),
            "location" => (msg.Location != null
                ? $"[Location: {msg.Location.Name ?? msg.Location.Address ?? $"{msg.Location.Latitude},{msg.Location.Longitude}"}]"
                : "[Location]", MessageType.Location, null),
            _ => ($"[{msg.Type ?? "Message"}]", MessageType.Other, null)
        };
    }
}

