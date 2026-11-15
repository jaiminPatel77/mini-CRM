using MiniCRM.Domain.Common;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Domain.Entities;

public class Message : BaseEntity, ITenantEntity
{
    public Guid MessageId { get; set; } = Guid.NewGuid();
    public Guid CompanyId { get; set; }
    public Guid LeadId { get; set; }
    public Guid? WhatsAppAccountId { get; set; }
    public string? WhatsAppMessageId { get; set; }
    public string MessageContent { get; set; } = string.Empty;
    public MessageType MessageType { get; set; } = MessageType.Text;
    public MessageDirection Direction { get; set; } = MessageDirection.Inbound;
    public string? MediaId { get; set; }
    public DateTime ReceivedAt { get; set; } = DateTime.UtcNow;

    // Navigations
    public Company Company { get; set; } = null!;
    public Lead Lead { get; set; } = null!;
}
