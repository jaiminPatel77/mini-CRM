using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class WhatsAppInboxItemConfiguration : IEntityTypeConfiguration<WhatsAppInboxItem>
{
    public void Configure(EntityTypeBuilder<WhatsAppInboxItem> builder)
    {
        builder.ToTable("WhatsAppInbox");

        builder.HasKey(i => i.InboxId);

        builder.Property(i => i.PayloadJson)
            .IsRequired();

        builder.Property(i => i.RawSignature)
            .HasMaxLength(256);

        builder.Property(i => i.PhoneNumberId)
            .HasMaxLength(50);

        builder.Property(i => i.Status)
            .IsRequired();

        builder.Property(i => i.RetryCount)
            .IsRequired();

        builder.Property(i => i.ErrorMessage)
            .HasMaxLength(2000);

        builder.Property(i => i.ReceivedAtUtc)
            .IsRequired();

        builder.Property(i => i.CreatedAt)
            .IsRequired();

        builder.HasIndex(i => new { i.Status, i.ReceivedAtUtc });
    }
}

