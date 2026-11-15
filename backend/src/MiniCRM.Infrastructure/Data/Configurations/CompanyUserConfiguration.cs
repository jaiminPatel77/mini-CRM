using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class CompanyUserConfiguration : IEntityTypeConfiguration<CompanyUser>
{
    public void Configure(EntityTypeBuilder<CompanyUser> builder)
    {
        builder.ToTable("CompanyUsers");

        builder.HasKey(cu => cu.CompanyUserId);

        builder.Property(cu => cu.CompanyId)
            .IsRequired();

        builder.Property(cu => cu.UserId)
            .IsRequired();

        builder.HasIndex(cu => new { cu.CompanyId, cu.UserId })
            .IsUnique();

        builder.HasOne(cu => cu.Company)
            .WithMany(c => c.CompanyUsers)
            .HasForeignKey(cu => cu.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(cu => cu.User)
            .WithMany(u => u.CompanyUsers)
            .HasForeignKey(cu => cu.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Property(cu => cu.Role)
            .IsRequired();

        builder.Property(cu => cu.IsActive)
            .IsRequired();

        builder.Property(cu => cu.JoinedAt)
            .IsRequired();
    }
}

