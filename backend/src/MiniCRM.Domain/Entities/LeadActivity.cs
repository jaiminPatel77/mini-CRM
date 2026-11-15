using MiniCRM.Domain.Common;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Domain.Entities;

public class LeadActivity : BaseEntity, ITenantEntity
{
    public Guid ActivityId { get; set; } = Guid.NewGuid();
    public Guid CompanyId { get; set; }
    public Guid LeadId { get; set; }
    public Guid? ActorUserId { get; set; }
    public ActivityActionType ActionType { get; set; }
    public string? OldValue { get; set; }
    public string? NewValue { get; set; }
    public string? MetadataJson { get; set; }

    // Navigations
    public Company Company { get; set; } = null!;
    public Lead Lead { get; set; } = null!;
    public User? ActorUser { get; set; }
}
