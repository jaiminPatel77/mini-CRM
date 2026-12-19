using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class SecurityAuditEventConfiguration : IEntityTypeConfiguration<SecurityAuditEvent>
{
    public void Configure(EntityTypeBuilder<SecurityAuditEvent> builder)
    {
        builder.ToTable("SecurityAuditEvents");

        builder.HasKey(e => e.Id);

        builder.Property(e => e.EventType)
            .IsRequired()
            .HasConversion<string>()
            .HasMaxLength(50);

        builder.Property(e => e.Email).HasMaxLength(256);
        builder.Property(e => e.IpAddress).HasMaxLength(100);
        builder.Property(e => e.UserAgent).HasMaxLength(256);
        builder.Property(e => e.Details).HasMaxLength(500);
        builder.Property(e => e.CreatedAt).IsRequired();

        // "Last sign-in" lookups and per-account history.
        builder.HasIndex(e => new { e.UserId, e.EventType, e.CreatedAt });
        // Time-ordered review / retention.
        builder.HasIndex(e => e.CreatedAt);
    }
}
