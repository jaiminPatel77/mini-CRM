using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using Xunit;

namespace MiniCRM.UnitTests;

public class CommentIsolationTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly DbContextOptions<MiniCrmDbContext> _options;
    private readonly TestTenantContext _tenantContext;

    private readonly Guid _companyAId = Guid.NewGuid();
    private readonly Guid _companyBId = Guid.NewGuid();
    private readonly Guid _userAId = Guid.NewGuid();
    private readonly Guid _userBId = Guid.NewGuid();

    public CommentIsolationTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        _options = new DbContextOptionsBuilder<MiniCrmDbContext>()
            .UseSqlite(_connection)
            .Options;

        _tenantContext = new TestTenantContext();

        using var db = CreateDbContext();
        db.Database.EnsureCreated();

        // Seed companies and users
        db.Companies.Add(new Company { CompanyId = _companyAId, CompanyName = "Company A", CompanyCode = "COMA" });
        db.Companies.Add(new Company { CompanyId = _companyBId, CompanyName = "Company B", CompanyCode = "COMB" });

        db.Users.Add(new User { UserId = _userAId, FullName = "User A", Email = "a@coma.com", PasswordHash = "hash" });
        db.Users.Add(new User { UserId = _userBId, FullName = "User B", Email = "b@comb.com", PasswordHash = "hash" });

        db.CompanyUsers.Add(new CompanyUser { CompanyId = _companyAId, UserId = _userAId, Role = CompanyRole.Admin });
        db.CompanyUsers.Add(new CompanyUser { CompanyId = _companyBId, UserId = _userBId, Role = CompanyRole.Admin });

        db.SaveChanges();
    }

    private MiniCrmDbContext CreateDbContext() => new(_options, _tenantContext);

    [Fact]
    public void WhenTenantAIsActive_OnlyCompanyACommentsAreVisible()
    {
        Guid leadAId;
        Guid leadBId;

        using (var db = CreateDbContext())
        {
            _tenantContext.SetTenant(_companyAId);
            var leadA = new Lead { CustomerName = "Lead A" };
            db.Leads.Add(leadA);
            db.SaveChanges();
            leadAId = leadA.LeadId;

            var commentA = new LeadComment
            {
                LeadId = leadAId,
                AuthorUserId = _userAId,
                Body = "Internal notes for Company A"
            };
            db.LeadComments.Add(commentA);
            db.SaveChanges();

            _tenantContext.SetTenant(_companyBId);
            var leadB = new Lead { CustomerName = "Lead B" };
            db.Leads.Add(leadB);
            db.SaveChanges();
            leadBId = leadB.LeadId;

            var commentB = new LeadComment
            {
                LeadId = leadBId,
                AuthorUserId = _userBId,
                Body = "Internal notes for Company B"
            };
            db.LeadComments.Add(commentB);
            db.SaveChanges();
        }

        using (var db = CreateDbContext())
        {
            _tenantContext.SetTenant(_companyAId);
            var comments = db.LeadComments.ToList();

            Assert.Single(comments);
            Assert.Equal("Internal notes for Company A", comments[0].Body);
            Assert.Equal(_companyAId, comments[0].CompanyId);
        }
    }

    [Fact]
    public void CrossTenantCommentInsert_IsRejected()
    {
        using var db = CreateDbContext();
        _tenantContext.SetTenant(_companyAId);

        var leadA = new Lead { CustomerName = "Lead A" };
        db.Leads.Add(leadA);
        db.SaveChanges();

        var maliciousComment = new LeadComment
        {
            CompanyId = _companyBId, // Cross-tenant company
            LeadId = leadA.LeadId,
            AuthorUserId = _userAId,
            Body = "Malicious comment"
        };

        db.LeadComments.Add(maliciousComment);

        var ex = Assert.Throws<InvalidOperationException>(() => db.SaveChanges());
        Assert.Contains("Cross-tenant write rejected", ex.Message);
    }

    public void Dispose()
    {
        _connection.Dispose();
    }

    private class TestTenantContext : ITenantContext
    {
        public Guid? CurrentCompanyId { get; private set; }
        public bool HasTenant => CurrentCompanyId.HasValue;
        public void SetTenant(Guid companyId) => CurrentCompanyId = companyId;
        public void ClearTenant() => CurrentCompanyId = null;
    }
}

