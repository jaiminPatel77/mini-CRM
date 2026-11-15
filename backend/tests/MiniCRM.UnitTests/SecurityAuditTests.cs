using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;
using Moq;
using Xunit;

namespace MiniCRM.UnitTests;

public class SecurityAuditTests
{
    private (MiniCrmDbContext db, Guid companyId, Guid leadId, Guid userId) SetupTestContext()
    {
        var companyId = Guid.NewGuid();
        var leadId = Guid.NewGuid();
        var userId = Guid.NewGuid();

        var tenantMock = new Mock<ITenantContext>();
        tenantMock.Setup(t => t.CurrentCompanyId).Returns(companyId);
        tenantMock.Setup(t => t.HasTenant).Returns(true);

        var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        var db = new MiniCrmDbContext(options, tenantMock.Object);
        db.Database.EnsureCreated();

        var company = new Company
        {
            CompanyId = companyId,
            CompanyName = "Audit Company",
            CompanyCode = "AUD",
            Status = CompanyStatus.Active
        };
        db.Companies.Add(company);

        var user = new User
        {
            UserId = userId,
            Email = "audit.user@company.local",
            FullName = "Audit User",
            PasswordHash = "hash"
        };
        db.Users.Add(user);

        var companyUser = new CompanyUser
        {
            CompanyId = companyId,
            UserId = userId,
            Role = CompanyRole.Employee,
            IsActive = true
        };
        db.CompanyUsers.Add(companyUser);

        var lead = new Lead
        {
            LeadId = leadId,
            CompanyId = companyId,
            CustomerName = "Target Lead",
            Status = LeadStatus.New,
            Source = LeadSource.Manual,
            Version = 1,
            CreatedAt = DateTime.UtcNow
        };
        db.Leads.Add(lead);
        db.SaveChanges();

        return (db, companyId, leadId, userId);
    }

    [Fact]
    public async Task CommentValidation_EmptyOrWhitespace_ThrowsArgumentException()
    {
        var (db, companyId, leadId, userId) = SetupTestContext();
        var tenantMock = new Mock<ITenantContext>();
        tenantMock.Setup(t => t.CurrentCompanyId).Returns(companyId);
        tenantMock.Setup(t => t.HasTenant).Returns(true);

        var activityMock = new Mock<ILeadActivityService>();
        var notifMock = new Mock<ICrmNotificationService>();
        var service = new CommentService(db, tenantMock.Object, activityMock.Object, notifMock.Object);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.CreateCommentAsync(leadId, new CreateCommentRequest("   "), userId));
    }

    [Fact]
    public async Task CommentValidation_Exceeding2000Characters_ThrowsArgumentException()
    {
        var (db, companyId, leadId, userId) = SetupTestContext();
        var tenantMock = new Mock<ITenantContext>();
        tenantMock.Setup(t => t.CurrentCompanyId).Returns(companyId);
        tenantMock.Setup(t => t.HasTenant).Returns(true);

        var activityMock = new Mock<ILeadActivityService>();
        var notifMock = new Mock<ICrmNotificationService>();
        var service = new CommentService(db, tenantMock.Object, activityMock.Object, notifMock.Object);

        var oversized = new string('A', 2001);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.CreateCommentAsync(leadId, new CreateCommentRequest(oversized), userId));
    }

    [Fact]
    public async Task CommentSecurity_InactiveMember_RejectedWithInvalidOperationException()
    {
        var (db, companyId, leadId, userId) = SetupTestContext();

        // Deactivate user in company
        var cu = await db.CompanyUsers.FirstAsync(c => c.UserId == userId);
        cu.IsActive = false;
        await db.SaveChangesAsync();

        var tenantMock = new Mock<ITenantContext>();
        tenantMock.Setup(t => t.CurrentCompanyId).Returns(companyId);
        tenantMock.Setup(t => t.HasTenant).Returns(true);

        var activityMock = new Mock<ILeadActivityService>();
        var notifMock = new Mock<ICrmNotificationService>();
        var service = new CommentService(db, tenantMock.Object, activityMock.Object, notifMock.Object);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateCommentAsync(leadId, new CreateCommentRequest("Legitimate message"), userId));
    }

    [Fact]
    public async Task CommentSecurity_XssPayload_StoredAsPlainTextSafely()
    {
        var (db, companyId, leadId, userId) = SetupTestContext();
        var tenantMock = new Mock<ITenantContext>();
        tenantMock.Setup(t => t.CurrentCompanyId).Returns(companyId);
        tenantMock.Setup(t => t.HasTenant).Returns(true);

        var activityMock = new Mock<ILeadActivityService>();
        var notifMock = new Mock<ICrmNotificationService>();
        var service = new CommentService(db, tenantMock.Object, activityMock.Object, notifMock.Object);

        var xssPayload = "<script>alert('XSS_ATTACK');</script><img src='x' onerror='stealCookie()' />";
        var result = await service.CreateCommentAsync(leadId, new CreateCommentRequest(xssPayload), userId);

        Assert.NotNull(result);
        Assert.Equal(xssPayload, result.Body);

        // Verify stored in DB exactly as text
        var stored = await db.LeadComments.FirstAsync(c => c.CommentId == result.CommentId);
        Assert.Equal(xssPayload, stored.Body);
    }
}
