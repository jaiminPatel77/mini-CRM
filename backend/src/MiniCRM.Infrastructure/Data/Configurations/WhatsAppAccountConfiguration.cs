using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class WhatsAppAccountConfiguration : IEntityTypeConfiguration<WhatsAppAccount>
{
    public void Configure(EntityTypeBuilder<WhatsAppAccount> builder)
    {
        builder.ToTable("WhatsAppAccounts");

        builder.HasKey(w => w.WhatsAppAccountId);

        builder.Property(w => w.CompanyId)
            .IsRequired();

        builder.Property(w => w.PhoneNumberId)
            .IsRequired()
            .HasMaxLength(50);

        builder.Property(w => w.WabaId)
            .IsRequired()
            .HasMaxLength(50);

        builder.Property(w => w.DisplayName)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(w => w.DisplayPhoneNumber)
            .IsRequired()
            .HasMaxLength(50);

        builder.Property(w => w.Status)
            .IsRequired();

        builder.Property(w => w.AccessTokenEncrypted)
            .HasMaxLength(1000);

        builder.Property(w => w.CreatedAt)
            .IsRequired();

        builder.HasIndex(w => w.PhoneNumberId)
            .IsUnique();

        builder.HasIndex(w => new { w.CompanyId, w.PhoneNumberId });

        builder.HasOne(w => w.Company)
            .WithMany(c => c.WhatsAppAccounts)
            .HasForeignKey(w => w.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

