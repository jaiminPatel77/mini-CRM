using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class MessageConfiguration : IEntityTypeConfiguration<Message>
{
    public void Configure(EntityTypeBuilder<Message> builder)
    {
        builder.ToTable("Messages");

        builder.HasKey(m => m.MessageId);

        builder.Property(m => m.CompanyId)
            .IsRequired();

        builder.Property(m => m.LeadId)
            .IsRequired();

        builder.Property(m => m.MessageContent)
            .IsRequired()
            .HasMaxLength(5000);

        builder.Property(m => m.WhatsAppMessageId)
            .HasMaxLength(150);

        builder.Property(m => m.MessageType)
            .IsRequired();

        builder.Property(m => m.Direction)
            .IsRequired();

        builder.Property(m => m.ReceivedAt)
            .IsRequired();

        builder.Property(m => m.CreatedAt)
            .IsRequired();

        // Unique per external message ID within company
        builder.HasIndex(m => new { m.CompanyId, m.WhatsAppMessageId })
            .IsUnique()
            .HasFilter("\"WhatsAppMessageId\" IS NOT NULL");

        builder.HasIndex(m => new { m.CompanyId, m.LeadId, m.ReceivedAt });

        // Composite foreign key enforcing company match
        builder.HasOne(m => m.Lead)
            .WithMany(l => l.Messages)
            .HasForeignKey(m => new { m.CompanyId, m.LeadId })
            .HasPrincipalKey(l => new { l.CompanyId, l.LeadId })
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(m => m.Company)
            .WithMany()
            .HasForeignKey(m => m.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

