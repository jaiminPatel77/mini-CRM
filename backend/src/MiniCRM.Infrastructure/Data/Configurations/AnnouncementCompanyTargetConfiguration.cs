using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class AnnouncementCompanyTargetConfiguration : IEntityTypeConfiguration<AnnouncementCompanyTarget>
{
    public void Configure(EntityTypeBuilder<AnnouncementCompanyTarget> builder)
    {
        builder.ToTable("AnnouncementCompanyTargets");

        builder.HasKey(t => new { t.AnnouncementId, t.CompanyId });

        builder.HasOne(t => t.Announcement)
            .WithMany(a => a.CompanyTargets)
            .HasForeignKey(t => t.AnnouncementId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(t => t.Company)
            .WithMany()
            .HasForeignKey(t => t.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

