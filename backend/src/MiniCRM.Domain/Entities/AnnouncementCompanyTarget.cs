namespace MiniCRM.Domain.Entities;

public class AnnouncementCompanyTarget
{
    public Guid AnnouncementId { get; set; }
    public Announcement? Announcement { get; set; }

    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }
}

