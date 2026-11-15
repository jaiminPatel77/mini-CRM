using MiniCRM.Domain.Common;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Domain.Entities;

public class WhatsAppInboxItem : BaseEntity
{
    public Guid InboxId { get; set; } = Guid.NewGuid();
    public string PayloadJson { get; set; } = string.Empty;
    public string? RawSignature { get; set; }
    public string? PhoneNumberId { get; set; }
    public WhatsAppInboxStatus Status { get; set; } = WhatsAppInboxStatus.Pending;
    public int RetryCount { get; set; } = 0;
    public string? ErrorMessage { get; set; }
    public DateTime ReceivedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ProcessedAtUtc { get; set; }
}

