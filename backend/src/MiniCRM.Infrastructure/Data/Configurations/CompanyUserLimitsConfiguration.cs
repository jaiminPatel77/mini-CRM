using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class CompanyUserLimitsConfiguration : IEntityTypeConfiguration<CompanyUserLimits>
{
    public void Configure(EntityTypeBuilder<CompanyUserLimits> builder)
    {
        builder.ToTable("CompanyUserLimits");

        builder.HasKey(l => l.LimitId);

        builder.HasIndex(l => l.CompanyId)
            .IsUnique();

        builder.HasOne(l => l.Company)
            .WithOne()
            .HasForeignKey<CompanyUserLimits>(l => l.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

