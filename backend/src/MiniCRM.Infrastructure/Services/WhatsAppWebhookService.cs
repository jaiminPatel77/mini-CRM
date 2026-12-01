using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class WhatsAppWebhookService : IWhatsAppWebhookService
{
    private readonly MiniCrmDbContext _db;
    private readonly IConfiguration _configuration;
    private readonly ILogger<WhatsAppWebhookService> _logger;

    public WhatsAppWebhookService(
        MiniCrmDbContext db,
        IConfiguration configuration,
        ILogger<WhatsAppWebhookService> logger)
    {
        _db = db;
        _configuration = configuration;
        _logger = logger;
    }

    public bool VerifyHubChallenge(string? mode, string? verifyToken, out string? error)
    {
        error = null;
        var configuredToken = _configuration["WhatsApp:VerifyToken"];

        if (string.IsNullOrWhiteSpace(configuredToken))
        {
            _logger.LogWarning("Webhook hub challenge rejected: WhatsApp:VerifyToken is not configured or empty.");
            error = "WhatsApp integration is not configured.";
            return false;
        }

        if (string.IsNullOrWhiteSpace(mode) || mode != "subscribe")
        {
            error = "Invalid hub.mode. Expected 'subscribe'.";
            return false;
        }

        if (string.IsNullOrWhiteSpace(verifyToken) || verifyToken != configuredToken)
        {
            error = "Invalid hub.verify_token.";
            return false;
        }

        return true;
    }

    public bool VerifySignature(byte[] bodyBytes, string? signatureHeader)
    {
        var appSecret = _configuration["WhatsApp:AppSecret"];
        if (string.IsNullOrWhiteSpace(appSecret))
        {
            _logger.LogWarning("Webhook signature verification failed: WhatsApp:AppSecret is not configured or empty.");
            return false;
        }

        if (bodyBytes == null || bodyBytes.Length == 0)
        {
            _logger.LogWarning("Webhook signature verification failed: empty request body.");
            return false;
        }

        if (string.IsNullOrWhiteSpace(signatureHeader))
        {
            _logger.LogWarning("Webhook signature verification failed: missing X-Hub-Signature-256 header.");
            return false;
        }

        const string prefix = "sha256=";
        if (!signatureHeader.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogWarning("Webhook signature verification failed: header does not start with sha256=.");
            return false;
        }

        var expectedHex = signatureHeader[prefix.Length..].Trim();
        byte[] expectedHash;
        try
        {
            expectedHash = Convert.FromHexString(expectedHex);
        }
        catch (FormatException)
        {
            _logger.LogWarning("Webhook signature verification failed: header hash is not valid hex.");
            return false;
        }

        var secretBytes = Encoding.UTF8.GetBytes(appSecret);

        using var hmac = new HMACSHA256(secretBytes);
        var actualHash = hmac.ComputeHash(bodyBytes);

        // Constant-time comparison to prevent timing attacks
        return CryptographicOperations.FixedTimeEquals(actualHash, expectedHash);
    }

    public async Task<Guid> EnqueueWebhookAsync(string payloadJson, string? signatureHeader, CancellationToken ct = default)
    {
        string? phoneNumberId = null;
        try
        {
            using var doc = JsonDocument.Parse(payloadJson);
            if (doc.RootElement.TryGetProperty("entry", out var entryArray) &&
                entryArray.ValueKind == JsonValueKind.Array &&
                entryArray.GetArrayLength() > 0)
            {
                var firstEntry = entryArray[0];
                if (firstEntry.TryGetProperty("changes", out var changesArray) &&
                    changesArray.ValueKind == JsonValueKind.Array &&
                    changesArray.GetArrayLength() > 0)
                {
                    var firstChange = changesArray[0];
                    if (firstChange.TryGetProperty("value", out var valueObj) &&
                        valueObj.TryGetProperty("metadata", out var metadataObj) &&
                        metadataObj.TryGetProperty("phone_number_id", out var phoneIdProp))
                    {
                        phoneNumberId = phoneIdProp.GetString();
                    }
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogDebug(ex, "Could not eagerly extract phoneNumberId from webhook JSON payload.");
        }

        var inboxItem = new WhatsAppInboxItem
        {
            InboxId = Guid.NewGuid(),
            PayloadJson = payloadJson,
            RawSignature = signatureHeader,
            PhoneNumberId = phoneNumberId,
            Status = WhatsAppInboxStatus.Pending,
            RetryCount = 0,
            ReceivedAtUtc = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow
        };

        _db.WhatsAppInbox.Add(inboxItem);
        await _db.SaveChangesAsync(ct);

        _logger.LogInformation("Enqueued WhatsApp webhook payload into inbox: InboxId={InboxId}, PhoneNumberId={PhoneNumberId}",
            inboxItem.InboxId, phoneNumberId);

        return inboxItem.InboxId;
    }
}

