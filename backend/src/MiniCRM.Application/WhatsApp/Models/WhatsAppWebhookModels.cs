using System.Text.Json.Serialization;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.WhatsApp.Models;

public class WhatsAppWebhookPayload
{
    [JsonPropertyName("object")]
    public string? Object { get; set; }

    [JsonPropertyName("entry")]
    public List<WhatsAppWebhookEntry>? Entry { get; set; }
}

public class WhatsAppWebhookEntry
{
    [JsonPropertyName("id")]
    public string? Id { get; set; }

    [JsonPropertyName("changes")]
    public List<WhatsAppWebhookChange>? Changes { get; set; }
}

public class WhatsAppWebhookChange
{
    [JsonPropertyName("field")]
    public string? Field { get; set; }

    [JsonPropertyName("value")]
    public WhatsAppWebhookValue? Value { get; set; }
}

public class WhatsAppWebhookValue
{
    [JsonPropertyName("messaging_product")]
    public string? MessagingProduct { get; set; }

    [JsonPropertyName("metadata")]
    public WhatsAppWebhookMetadata? Metadata { get; set; }

    [JsonPropertyName("contacts")]
    public List<WhatsAppWebhookContact>? Contacts { get; set; }

    [JsonPropertyName("messages")]
    public List<WhatsAppWebhookMessage>? Messages { get; set; }

    [JsonPropertyName("statuses")]
    public List<WhatsAppWebhookStatusUpdate>? Statuses { get; set; }
}

public class WhatsAppWebhookMetadata
{
    [JsonPropertyName("display_phone_number")]
    public string? DisplayPhoneNumber { get; set; }

    [JsonPropertyName("phone_number_id")]
    public string? PhoneNumberId { get; set; }
}

public class WhatsAppWebhookContact
{
    [JsonPropertyName("profile")]
    public WhatsAppWebhookProfile? Profile { get; set; }

    [JsonPropertyName("wa_id")]
    public string? WaId { get; set; }
}

public class WhatsAppWebhookProfile
{
    [JsonPropertyName("name")]
    public string? Name { get; set; }
}

public class WhatsAppWebhookMessage
{
    [JsonPropertyName("from")]
    public string? From { get; set; }

    [JsonPropertyName("id")]
    public string? Id { get; set; }

    [JsonPropertyName("timestamp")]
    public string? Timestamp { get; set; }

    [JsonPropertyName("type")]
    public string? Type { get; set; }

    [JsonPropertyName("text")]
    public WhatsAppTextMessage? Text { get; set; }

    [JsonPropertyName("image")]
    public WhatsAppMediaMessage? Image { get; set; }

    [JsonPropertyName("audio")]
    public WhatsAppMediaMessage? Audio { get; set; }

    [JsonPropertyName("video")]
    public WhatsAppMediaMessage? Video { get; set; }

    [JsonPropertyName("document")]
    public WhatsAppDocumentMessage? Document { get; set; }

    [JsonPropertyName("location")]
    public WhatsAppLocationMessage? Location { get; set; }
}

public class WhatsAppTextMessage
{
    [JsonPropertyName("body")]
    public string? Body { get; set; }
}

public class WhatsAppMediaMessage
{
    [JsonPropertyName("id")]
    public string? Id { get; set; }

    [JsonPropertyName("mime_type")]
    public string? MimeType { get; set; }

    [JsonPropertyName("sha256")]
    public string? Sha256 { get; set; }

    [JsonPropertyName("caption")]
    public string? Caption { get; set; }
}

public class WhatsAppDocumentMessage : WhatsAppMediaMessage
{
    [JsonPropertyName("filename")]
    public string? Filename { get; set; }
}

public class WhatsAppLocationMessage
{
    [JsonPropertyName("latitude")]
    public double Latitude { get; set; }

    [JsonPropertyName("longitude")]
    public double Longitude { get; set; }

    [JsonPropertyName("name")]
    public string? Name { get; set; }

    [JsonPropertyName("address")]
    public string? Address { get; set; }
}

public class WhatsAppWebhookStatusUpdate
{
    [JsonPropertyName("id")]
    public string? Id { get; set; }

    [JsonPropertyName("status")]
    public string? Status { get; set; }

    [JsonPropertyName("timestamp")]
    public string? Timestamp { get; set; }

    [JsonPropertyName("recipient_id")]
    public string? RecipientId { get; set; }
}

public record WhatsAppAccountDto(
    Guid WhatsAppAccountId,
    Guid CompanyId,
    string PhoneNumberId,
    string WabaId,
    string DisplayName,
    string DisplayPhoneNumber,
    WhatsAppAccountStatus Status,
    DateTime CreatedAt,
    bool HasAccessToken = false
);

/// <summary>Outbound free-form text reply to a lead over the WhatsApp Cloud API.</summary>
public record SendWhatsAppMessageRequest(string Body);

/// <summary>Partial update of a registered WhatsApp account. Null fields are left unchanged.</summary>
public record UpdateWhatsAppAccountRequest(
    string? DisplayName = null,
    string? AccessToken = null,
    WhatsAppAccountStatus? Status = null
);

public record WhatsAppSendResult(bool Success, string? WhatsAppMessageId, string? Error, int? StatusCode = null);

public record RegisterWhatsAppAccountRequest(
    string PhoneNumberId,
    string WabaId,
    string DisplayName,
    string DisplayPhoneNumber,
    string? AccessToken = null
);

