using MiniCRM.Domain.Common;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Domain.Entities;

public class Lead : BaseEntity, ITenantEntity
{
    public Guid LeadId { get; set; } = Guid.NewGuid();
    public Guid CompanyId { get; set; }
    public Guid? WhatsAppAccountId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? WhatsAppUserId { get; set; }
    public LeadStatus Status { get; set; } = LeadStatus.New;
    public LeadSource Source { get; set; } = LeadSource.Manual;
    public Guid? AssignedToUserId { get; set; }
    public string? FirstMessage { get; set; }
    public string? LastMessage { get; set; }
    public DateTime? LastMessageAt { get; set; }
    public int Version { get; set; } = 1;

    // Navigations
    public Company Company { get; set; } = null!;
    public User? AssignedToUser { get; set; }
    public ICollection<Message> Messages { get; set; } = new List<Message>();
    public ICollection<LeadActivity> Activities { get; set; } = new List<LeadActivity>();
    public ICollection<LeadComment> Comments { get; set; } = new List<LeadComment>();
}
