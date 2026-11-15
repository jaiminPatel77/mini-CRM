using MiniCRM.Domain.Common;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Domain.Entities;

public class Announcement : BaseEntity
{
    public Guid AnnouncementId { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public AnnouncementPriority Priority { get; set; } = AnnouncementPriority.Standard;
    public AnnouncementAudience Audience { get; set; } = AnnouncementAudience.Both;
    public AnnouncementTargetScope TargetScope { get; set; } = AnnouncementTargetScope.AllCompanies;
    public Guid CreatedByUserId { get; set; }
    public User? CreatedByUser { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public AnnouncementStatus Status { get; set; } = AnnouncementStatus.Draft;

    public ICollection<AnnouncementCompanyTarget> CompanyTargets { get; set; } = new List<AnnouncementCompanyTarget>();
    public ICollection<UserNotification> UserNotifications { get; set; } = new List<UserNotification>();
}

