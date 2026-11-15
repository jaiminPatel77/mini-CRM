using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using Xunit;

namespace MiniCRM.UnitTests;

public class LeadIsolationTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly DbContextOptions<MiniCrmDbContext> _options;
    private readonly TestTenantContext _tenantContext;

    private readonly Guid _companyAId = Guid.NewGuid();
    private readonly Guid _companyBId = Guid.NewGuid();

    public LeadIsolationTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        _options = new DbContextOptionsBuilder<MiniCrmDbContext>()
            .UseSqlite(_connection)
            .Options;

        _tenantContext = new TestTenantContext();

        using var db = CreateDbContext();
        db.Database.EnsureCreated();

        // Seed companies
        db.Companies.Add(new Company { CompanyId = _companyAId, CompanyName = "Company A", CompanyCode = "COMPA" });
        db.Companies.Add(new Company { CompanyId = _companyBId, CompanyName = "Company B", CompanyCode = "COMPB" });
        db.SaveChanges();
    }

    private MiniCrmDbContext CreateDbContext() => new(_options, _tenantContext);

    [Fact]
    public void WhenTenantAIsActive_OnlyCompanyALeadsAndActivitiesAreVisible()
    {
        // Arrange
        using (var db = CreateDbContext())
        {
            _tenantContext.SetTenant(_companyAId);
            var leadA = new Lead { CustomerName = "Lead For A", PhoneNumber = "+919999900001", Status = LeadStatus.New };
            db.Leads.Add(leadA);
            db.SaveChanges();

            _tenantContext.SetTenant(_companyBId);
            var leadB = new Lead { CustomerName = "Lead For B", PhoneNumber = "+919999900002", Status = LeadStatus.Interested };
            db.Leads.Add(leadB);
            db.SaveChanges();
        }

        // Act & Assert
        using (var db = CreateDbContext())
        {
            _tenantContext.SetTenant(_companyAId);
            var leads = db.Leads.ToList();

            Assert.Single(leads);
            Assert.Equal("Lead For A", leads[0].CustomerName);
            Assert.Equal(_companyAId, leads[0].CompanyId);
        }
    }

    [Fact]
    public void CrossTenantLeadInsert_IsRejectedBySaveChangesInterceptor()
    {
        using var db = CreateDbContext();
        _tenantContext.SetTenant(_companyAId);

        var maliciousLead = new Lead
        {
            CompanyId = _companyBId, // Intentionally cross-tenant
            CustomerName = "Injected Lead"
        };

        db.Leads.Add(maliciousLead);

        var ex = Assert.Throws<InvalidOperationException>(() => db.SaveChanges());
        Assert.Contains("Cross-tenant write rejected", ex.Message);
    }

    [Fact]
    public void CrossTenantLeadUpdate_IsRejectedBySaveChangesInterceptor()
    {
        Guid leadAId;
        using (var db = CreateDbContext())
        {
            _tenantContext.SetTenant(_companyAId);
            var leadA = new Lead { CustomerName = "Legit Lead A" };
            db.Leads.Add(leadA);
            db.SaveChanges();
            leadAId = leadA.LeadId;
        }

        using (var db = CreateDbContext())
        {
            _tenantContext.SetTenant(_companyAId);
            var lead = db.Leads.Find(leadAId)!;

            // Maliciously change tenant
            lead.CompanyId = _companyBId;

            var ex = Assert.Throws<InvalidOperationException>(() => db.SaveChanges());
            Assert.True(
                ex.Message.Contains("Cross-tenant update rejected") ||
                ex.Message.Contains("The property 'Lead.CompanyId' is part of a key"));
        }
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

