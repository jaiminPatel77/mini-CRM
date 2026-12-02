using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class LeadConfiguration : IEntityTypeConfiguration<Lead>
{
    public void Configure(EntityTypeBuilder<Lead> builder)
    {
        builder.ToTable("Leads");

        builder.HasKey(l => l.LeadId);

        // Referenced unique alternate key for composite child FKs
        builder.HasAlternateKey(l => new { l.CompanyId, l.LeadId });

        builder.Property(l => l.CompanyId)
            .IsRequired();

        builder.Property(l => l.CustomerName)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(l => l.PhoneNumber)
            .HasMaxLength(30);

        builder.Property(l => l.WhatsAppUserId)
            .HasMaxLength(100);

        builder.Property(l => l.Status)
            .IsRequired();

        builder.Property(l => l.Source)
            .IsRequired();

        builder.Property(l => l.FirstMessage)
            .HasMaxLength(2000);

        builder.Property(l => l.LastMessage)
            .HasMaxLength(2000);

        builder.Property(l => l.Version)
            .IsConcurrencyToken()
            .IsRequired();

        builder.Property(l => l.CreatedAt)
            .IsRequired();

        // One lead per (CompanyId, PhoneNumber) when PhoneNumber is not null
        builder.HasIndex(l => new { l.CompanyId, l.PhoneNumber })
            .IsUnique()
            .HasFilter("\"PhoneNumber\" IS NOT NULL");

        builder.HasIndex(l => new { l.CompanyId, l.Status });
        builder.HasIndex(l => new { l.CompanyId, l.AssignedToUserId });
        builder.HasIndex(l => new { l.CompanyId, l.CreatedAt });

        // Lead list sorted by last WhatsApp activity
        builder.HasIndex(l => new { l.CompanyId, l.LastMessageAt });

        // Inbound WhatsApp matching (sender wa_id)
        builder.HasIndex(l => new { l.CompanyId, l.WhatsAppUserId });

        builder.HasOne(l => l.Company)
            .WithMany()
            .HasForeignKey(l => l.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(l => l.AssignedToUser)
            .WithMany()
            .HasForeignKey(l => l.AssignedToUserId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

