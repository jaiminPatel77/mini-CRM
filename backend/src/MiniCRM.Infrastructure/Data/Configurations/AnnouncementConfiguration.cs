using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class AnnouncementConfiguration : IEntityTypeConfiguration<Announcement>
{
    public void Configure(EntityTypeBuilder<Announcement> builder)
    {
        builder.ToTable("Announcements");

        builder.HasKey(a => a.AnnouncementId);

        builder.Property(a => a.Title)
            .IsRequired()
            .HasMaxLength(250);

        builder.Property(a => a.Body)
            .IsRequired();

        builder.HasOne(a => a.CreatedByUser)
            .WithMany()
            .HasForeignKey(a => a.CreatedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(a => a.CompanyTargets)
            .WithOne(t => t.Announcement)
            .HasForeignKey(t => t.AnnouncementId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(a => a.UserNotifications)
            .WithOne(n => n.Announcement)
            .HasForeignKey(n => n.AnnouncementId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

