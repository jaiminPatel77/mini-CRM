using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;

namespace MiniCRM.UnitTests;

public class MultiTenantIsolationTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly TenantContext _tenantContext;
    private readonly DbContextOptions<MiniCrmDbContext> _options;

    // Seeded IDs
    private readonly Guid _companyAId = Guid.NewGuid();
    private readonly Guid _companyBId = Guid.NewGuid();
    private readonly Guid _userAId = Guid.NewGuid();
    private readonly Guid _userBId = Guid.NewGuid();

    public MultiTenantIsolationTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        _options = new DbContextOptionsBuilder<MiniCrmDbContext>()
            .UseSqlite(_connection)
            .Options;

        _tenantContext = new TenantContext();

        // Seed initial schema and test tenants
        using var seedContext = new MiniCrmDbContext(_options, _tenantContext);
        seedContext.Database.EnsureCreated();

        var companyA = new Company
        {
            CompanyId = _companyAId,
            CompanyName = "Alpha Logistics",
            CompanyCode = "ALPHA",
            Status = CompanyStatus.Active
        };

        var companyB = new Company
        {
            CompanyId = _companyBId,
            CompanyName = "Beta Enterprises",
            CompanyCode = "BETA",
            Status = CompanyStatus.Active
        };

        var userA = new User
        {
            UserId = _userAId,
            FullName = "Alice Admin",
            Email = "alice@alpha.com",
            PasswordHash = "hash_a",
            IsActive = true
        };

        var userB = new User
        {
            UserId = _userBId,
            FullName = "Bob Admin",
            Email = "bob@beta.com",
            PasswordHash = "hash_b",
            IsActive = true
        };

        var companyUserA = new CompanyUser
        {
            CompanyUserId = Guid.NewGuid(),
            CompanyId = _companyAId,
            UserId = _userAId,
            Role = CompanyRole.Admin,
            IsActive = true
        };

        var companyUserB = new CompanyUser
        {
            CompanyUserId = Guid.NewGuid(),
            CompanyId = _companyBId,
            UserId = _userBId,
            Role = CompanyRole.Admin,
            IsActive = true
        };

        seedContext.Companies.AddRange(companyA, companyB);
        seedContext.Users.AddRange(userA, userB);
        seedContext.CompanyUsers.AddRange(companyUserA, companyUserB);
        seedContext.SaveChanges();
    }

    [Fact]
    public async Task QueryFilter_WhenCompanyAActive_OnlyReturnsCompanyARecords()
    {
        _tenantContext.SetTenant(_companyAId);
        using var context = new MiniCrmDbContext(_options, _tenantContext);

        var visibleCompanyUsers = await context.CompanyUsers.ToListAsync();

        Assert.Single(visibleCompanyUsers);
        Assert.Equal(_companyAId, visibleCompanyUsers[0].CompanyId);
        Assert.Equal(_userAId, visibleCompanyUsers[0].UserId);
    }

    [Fact]
    public async Task QueryFilter_WhenCompanyBActive_OnlyReturnsCompanyBRecords()
    {
        _tenantContext.SetTenant(_companyBId);
        using var context = new MiniCrmDbContext(_options, _tenantContext);

        var visibleCompanyUsers = await context.CompanyUsers.ToListAsync();

        Assert.Single(visibleCompanyUsers);
        Assert.Equal(_companyBId, visibleCompanyUsers[0].CompanyId);
        Assert.Equal(_userBId, visibleCompanyUsers[0].UserId);
    }

    [Fact]
    public async Task QueryFilter_WhenNoTenantActive_FailsClosedAndReturnsNoRecords()
    {
        _tenantContext.ClearTenant();
        using var context = new MiniCrmDbContext(_options, _tenantContext);

        var visibleCompanyUsers = await context.CompanyUsers.ToListAsync();

        Assert.Empty(visibleCompanyUsers);
    }

    [Fact]
    public async Task QueryFilter_WhenNoTenantActive_FailsClosedForEveryTenantEntity()
    {
        var waAccount = new WhatsAppAccount
        {
            WhatsAppAccountId = Guid.NewGuid(),
            CompanyId = _companyAId,
            PhoneNumberId = "pn-alpha",
            WabaId = "waba-alpha",
            DisplayName = "Alpha WA",
            DisplayPhoneNumber = "+910000000001",
            Status = WhatsAppAccountStatus.Active
        };

        _tenantContext.SetTenant(_companyAId);
        using (var seed = new MiniCrmDbContext(_options, _tenantContext))
        {
            var lead = new Lead { CustomerName = "Alpha Lead", PhoneNumber = "+919000000001" };
            seed.Leads.Add(lead);
            seed.WhatsAppAccounts.Add(waAccount);
            await seed.SaveChangesAsync();

            seed.LeadActivities.Add(new LeadActivity { LeadId = lead.LeadId, ActorUserId = _userAId, ActionType = ActivityActionType.LeadCreated });
            seed.LeadComments.Add(new LeadComment { LeadId = lead.LeadId, AuthorUserId = _userAId, Body = "note" });
            seed.Messages.Add(new Message { LeadId = lead.LeadId, MessageContent = "hi" });
            await seed.SaveChangesAsync();
        }

        _tenantContext.ClearTenant();
        using var context = new MiniCrmDbContext(_options, _tenantContext);

        Assert.Empty(await context.Leads.ToListAsync());
        Assert.Empty(await context.LeadActivities.ToListAsync());
        Assert.Empty(await context.LeadComments.ToListAsync());
        Assert.Empty(await context.Messages.ToListAsync());
        Assert.Empty(await context.WhatsAppAccounts.ToListAsync());

        // Privileged system code must opt out explicitly.
        Assert.Single(await context.Leads.IgnoreQueryFilters().ToListAsync());
    }

    [Fact]
    public async Task SaveChanges_WhenNoTenantActive_RejectsTenantEntityWithoutCompanyId()
    {
        _tenantContext.ClearTenant();
        using var context = new MiniCrmDbContext(_options, _tenantContext);

        context.Leads.Add(new Lead { CustomerName = "Orphan Lead", PhoneNumber = "+919000000002" });

        var exception = await Assert.ThrowsAsync<InvalidOperationException>(() => context.SaveChangesAsync());
        Assert.Contains("Tenant-less write rejected", exception.Message);
    }

    [Fact]
    public async Task SaveChanges_WhenNoTenantActive_AllowsTenantEntityWithExplicitCompanyId()
    {
        _tenantContext.ClearTenant();
        using var context = new MiniCrmDbContext(_options, _tenantContext);

        var lead = new Lead { CompanyId = _companyBId, CustomerName = "System Lead", PhoneNumber = "+919000000003" };
        context.Leads.Add(lead);
        await context.SaveChangesAsync();

        var stored = await context.Leads.IgnoreQueryFilters().SingleAsync(l => l.LeadId == lead.LeadId);
        Assert.Equal(_companyBId, stored.CompanyId);
    }

    [Fact]
    public async Task IgnoreQueryFilters_BypassesFilterForPrivilegedOperations()
    {
        _tenantContext.SetTenant(_companyAId);
        using var context = new MiniCrmDbContext(_options, _tenantContext);

        var allCompanyUsers = await context.CompanyUsers.IgnoreQueryFilters().ToListAsync();

        Assert.Equal(2, allCompanyUsers.Count);
    }

    [Fact]
    public async Task SaveChanges_AutoAssignsCompanyId_WhenEntityCompanyIdIsEmpty()
    {
        _tenantContext.SetTenant(_companyAId);
        using var context = new MiniCrmDbContext(_options, _tenantContext);

        var newUser = new User
        {
            UserId = Guid.NewGuid(),
            FullName = "Charlie Employee",
            Email = "charlie@alpha.com"
        };
        context.Users.Add(newUser);

        var newCompanyUser = new CompanyUser
        {
            CompanyUserId = Guid.NewGuid(),
            CompanyId = Guid.Empty, // Should be auto-populated
            UserId = newUser.UserId,
            Role = CompanyRole.Employee
        };
        context.CompanyUsers.Add(newCompanyUser);

        await context.SaveChangesAsync();

        Assert.Equal(_companyAId, newCompanyUser.CompanyId);
    }

    [Fact]
    public async Task SaveChanges_RejectsCrossTenantInsert_WhenCompanyIdMismatchesActiveTenant()
    {
        _tenantContext.SetTenant(_companyAId);
        using var context = new MiniCrmDbContext(_options, _tenantContext);

        var newUser = new User
        {
            UserId = Guid.NewGuid(),
            FullName = "Intruder User",
            Email = "intruder@beta.com"
        };
        context.Users.Add(newUser);

        var illegalCompanyUser = new CompanyUser
        {
            CompanyUserId = Guid.NewGuid(),
            CompanyId = _companyBId, // Intentionally trying to inject into Company B while active in A
            UserId = newUser.UserId,
            Role = CompanyRole.Employee
        };
        context.CompanyUsers.Add(illegalCompanyUser);

        var exception = await Assert.ThrowsAsync<InvalidOperationException>(() => context.SaveChangesAsync());
        Assert.Contains("Cross-tenant write rejected", exception.Message);
    }

    [Fact]
    public async Task SaveChanges_RejectsCrossTenantUpdate_WhenModifyingEntityToDifferentTenant()
    {
        _tenantContext.SetTenant(_companyAId);
        using var context = new MiniCrmDbContext(_options, _tenantContext);

        var companyUser = await context.CompanyUsers.FirstAsync(cu => cu.CompanyId == _companyAId);
        companyUser.CompanyId = _companyBId; // Attempting to alter ownership to Company B

        var exception = await Assert.ThrowsAsync<InvalidOperationException>(() => context.SaveChangesAsync());
        Assert.Contains("Cross-tenant update rejected", exception.Message);
    }

    public void Dispose()
    {
        _connection.Dispose();
    }
}

