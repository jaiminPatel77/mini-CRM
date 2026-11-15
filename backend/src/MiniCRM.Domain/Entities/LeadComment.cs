using MiniCRM.Domain.Common;

namespace MiniCRM.Domain.Entities;

public class LeadComment : BaseEntity, ITenantEntity
{
    public Guid CommentId { get; set; } = Guid.NewGuid();
    public Guid CompanyId { get; set; }
    public Guid LeadId { get; set; }
    public Guid AuthorUserId { get; set; }
    public string Body { get; set; } = string.Empty;

    // Navigations
    public Company Company { get; set; } = null!;
    public Lead Lead { get; set; } = null!;
    public User AuthorUser { get; set; } = null!;
}

