using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class LeadActivityConfiguration : IEntityTypeConfiguration<LeadActivity>
{
    public void Configure(EntityTypeBuilder<LeadActivity> builder)
    {
        builder.ToTable("LeadActivities");

        builder.HasKey(la => la.ActivityId);

        builder.Property(la => la.CompanyId)
            .IsRequired();

        builder.Property(la => la.LeadId)
            .IsRequired();

        builder.Property(la => la.ActionType)
            .IsRequired();

        builder.Property(la => la.OldValue)
            .HasMaxLength(500);

        builder.Property(la => la.NewValue)
            .HasMaxLength(500);

        builder.Property(la => la.MetadataJson)
            .HasMaxLength(2000);

        builder.Property(la => la.CreatedAt)
            .IsRequired();

        builder.HasIndex(la => new { la.CompanyId, la.LeadId, la.CreatedAt });

        // Company-wide timeline (dashboard recent activities, /activities page): ORDER BY CreatedAt DESC per tenant
        builder.HasIndex(la => new { la.CompanyId, la.CreatedAt });

        // Composite foreign key enforcing company match
        builder.HasOne(la => la.Lead)
            .WithMany(l => l.Activities)
            .HasForeignKey(la => new { la.CompanyId, la.LeadId })
            .HasPrincipalKey(l => new { l.CompanyId, l.LeadId })
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(la => la.ActorUser)
            .WithMany()
            .HasForeignKey(la => la.ActorUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(la => la.Company)
            .WithMany()
            .HasForeignKey(la => la.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

