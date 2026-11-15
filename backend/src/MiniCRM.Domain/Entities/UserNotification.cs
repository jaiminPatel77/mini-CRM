using MiniCRM.Domain.Common;

namespace MiniCRM.Domain.Entities;

public class UserNotification : BaseEntity, ITenantEntity
{
    public Guid NotificationId { get; set; } = Guid.NewGuid();

    public Guid AnnouncementId { get; set; }
    public Announcement? Announcement { get; set; }

    public Guid UserId { get; set; }
    public User? User { get; set; }

    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }

    public bool IsRead { get; set; } = false;
    public DateTime? ReadAtUtc { get; set; }
}

