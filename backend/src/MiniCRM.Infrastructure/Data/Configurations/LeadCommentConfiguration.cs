using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data.Configurations;

public class LeadCommentConfiguration : IEntityTypeConfiguration<LeadComment>
{
    public void Configure(EntityTypeBuilder<LeadComment> builder)
    {
        builder.ToTable("LeadComments");

        builder.HasKey(lc => lc.CommentId);

        builder.Property(lc => lc.CompanyId)
            .IsRequired();

        builder.Property(lc => lc.LeadId)
            .IsRequired();

        builder.Property(lc => lc.AuthorUserId)
            .IsRequired();

        builder.Property(lc => lc.Body)
            .IsRequired()
            .HasMaxLength(2000);

        builder.Property(lc => lc.CreatedAt)
            .IsRequired();

        builder.HasIndex(lc => new { lc.CompanyId, lc.LeadId, lc.CreatedAt });

        // Company-wide notes feed (GET /api/v1/comments/recent)
        builder.HasIndex(lc => new { lc.CompanyId, lc.CreatedAt });

        // Composite foreign key enforcing company match
        builder.HasOne(lc => lc.Lead)
            .WithMany(l => l.Comments)
            .HasForeignKey(lc => new { lc.CompanyId, lc.LeadId })
            .HasPrincipalKey(l => new { l.CompanyId, l.LeadId })
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(lc => lc.AuthorUser)
            .WithMany()
            .HasForeignKey(lc => lc.AuthorUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(lc => lc.Company)
            .WithMany()
            .HasForeignKey(lc => lc.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

