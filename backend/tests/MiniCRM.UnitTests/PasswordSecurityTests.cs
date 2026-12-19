using Microsoft.AspNetCore.SignalR;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using MiniCRM.Api.Hubs;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Common.Security;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;
using Moq;
using Xunit;

namespace MiniCRM.UnitTests;

public class PasswordPolicyTests
{
    [Theory]
    [InlineData("")]
    [InlineData("Short-pw1")]                    // 9 chars
    [InlineData("aaaaaaaaaaaaaaaa")]             // repetitive
    [InlineData("abababababababab")]             // 2 distinct characters
    [InlineData("1234567890123")]                // sequence
    [InlineData("qwertyuiopasdf")]               // keyboard walk
    [InlineData("password123456")]               // common password
    [InlineData("Password@2026!")]               // common word + digits/symbols
    [InlineData("Welcome@123456")]               // common word + digits
    [InlineData("Admin@Password123!")]           // common words (also leetspeak 'a@p' form)
    [InlineData("P@ssw0rd-P@ssw0rd")]            // leetspeak of a common word
    [InlineData("Rohan@12345678")]               // short word + number run
    [InlineData("Tulip-qwertyuiop")]             // short word + keyboard run
    [InlineData("MiniCrm@2026!!")]               // product name
    public void Rejects_weak_passwords(string password)
    {
        Assert.NotNull(PasswordPolicy.Validate(password, new PasswordContext("someone@example.org")));
    }

    [Theory]
    [InlineData("Quiet-Meadow-Falcon-58")]
    [InlineData("correct horse battery staple")]
    [InlineData("tr0mbone-Gecko-satchel")]
    [InlineData("Quiet-Meadow-123456")]          // long enough without counting the run
    [InlineData("जलवायु-परिवर्तन-2026")]          // non-Latin characters are fine
    public void Accepts_strong_passwords_without_composition_rules(string password)
    {
        Assert.Null(PasswordPolicy.Validate(password, new PasswordContext("someone@example.org")));
    }

    [Fact]
    public void Rejects_passwords_based_on_the_users_own_details()
    {
        var context = new PasswordContext("priya.shah@acmetools.in", "Priya Shah", "Acme Tools");
        Assert.NotNull(PasswordPolicy.Validate("priya.shah@acmetools.in", context));
        Assert.NotNull(PasswordPolicy.Validate("Priya.Shah#2026!", context));
        Assert.NotNull(PasswordPolicy.Validate("AcmeTools@2026", context));
        Assert.NotNull(PasswordPolicy.Validate("Shah-Acme-Tools-1", context));
        Assert.NotNull(PasswordPolicy.Validate("AdminPassword-2026", context));   // joined common words
        Assert.Null(PasswordPolicy.Validate("Quiet-Meadow-Falcon-58", context));
        Assert.Null(PasswordPolicy.Validate("Acme-Lighthouse-Orbit-9", context)); // a context word among others is fine
    }

    [Fact]
    public void Platform_owner_needs_sixteen_characters()
    {
        var owner = new PasswordContext("owner@example.org", "Owner", null, IsPlatformOwner: true);
        var fifteen = "Tulip-Gravel-7q";
        Assert.Equal(15, fifteen.Length);
        Assert.Null(PasswordPolicy.Validate(fifteen, new PasswordContext("owner@example.org")));
        Assert.Contains("16", PasswordPolicy.Validate(fifteen, owner));
        Assert.Null(PasswordPolicy.Validate("Tulip-Gravel-7q-Xy", owner));
    }

    [Fact]
    public void Allows_up_to_128_characters_and_rejects_longer()
    {
        var context = new PasswordContext("someone@example.org");
        var ok = string.Concat(Enumerable.Repeat("Quiet-Meadow-", 10))[..128];
        Assert.Null(PasswordPolicy.Validate(ok, context));
        Assert.NotNull(PasswordPolicy.Validate(ok + "x", context));
    }
}

public class LockoutOptionsTests
{
    [Fact]
    public void Default_schedule_pauses_after_five_failures_doubling_to_fifteen_minutes()
    {
        var options = LockoutOptions.From(null);
        Assert.Null(options.LockoutFor(4));
        Assert.Equal(TimeSpan.FromMinutes(1), options.LockoutFor(5));
        Assert.Equal(TimeSpan.FromMinutes(2), options.LockoutFor(6));
        Assert.Equal(TimeSpan.FromMinutes(8), options.LockoutFor(8));
        Assert.Equal(TimeSpan.FromMinutes(15), options.LockoutFor(9));
        Assert.Equal(TimeSpan.FromMinutes(15), options.LockoutFor(500)); // never permanent, never unbounded
    }

    [Fact]
    public void Threshold_zero_disables_lockout()
    {
        var options = new LockoutOptions(0, TimeSpan.FromMinutes(1), TimeSpan.FromMinutes(15));
        Assert.Null(options.LockoutFor(1000));
    }
}

public class TemporaryPasswordGeneratorTests
{
    [Fact]
    public void Generates_unique_policy_compliant_passwords_without_lookalike_characters()
    {
        var context = new PasswordContext("someone@example.org", "Some One", "Example Org");
        var generated = Enumerable.Range(0, 200).Select(_ => TemporaryPasswordGenerator.Generate(context)).ToList();

        Assert.Equal(generated.Count, generated.Distinct().Count());
        foreach (var password in generated)
        {
            Assert.Equal(23, password.Length); // 4 groups of 5 + 3 dashes
            Assert.Null(PasswordPolicy.Validate(password, context));
            Assert.DoesNotContain(password, c => "0O1lI".Contains(c));
        }
    }
}

public class HubConnectionRegistryTests
{
    [Fact]
    public void DisconnectUser_aborts_only_that_users_connections()
    {
        var registry = new HubConnectionRegistry(Mock.Of<ILogger<HubConnectionRegistry>>());
        var alice = Guid.NewGuid();
        var bob = Guid.NewGuid();

        var a1 = MockContext("a1");
        var a2 = MockContext("a2");
        var b1 = MockContext("b1");
        registry.Register(alice, a1.Object);
        registry.Register(alice, a2.Object);
        registry.Register(bob, b1.Object);

        registry.DisconnectUser(alice);

        a1.Verify(c => c.Abort(), Times.Once);
        a2.Verify(c => c.Abort(), Times.Once);
        b1.Verify(c => c.Abort(), Times.Never);
        Assert.Equal(0, registry.CountFor(alice));
        Assert.Equal(1, registry.CountFor(bob));
    }

    [Fact]
    public void Unregistered_connections_are_not_aborted()
    {
        var registry = new HubConnectionRegistry(Mock.Of<ILogger<HubConnectionRegistry>>());
        var user = Guid.NewGuid();
        var connection = MockContext("c1");
        registry.Register(user, connection.Object);
        registry.Unregister(user, "c1");

        registry.DisconnectUser(user);

        connection.Verify(c => c.Abort(), Times.Never);
    }

    private static Mock<HubCallerContext> MockContext(string connectionId)
    {
        var context = new Mock<HubCallerContext>();
        context.SetupGet(c => c.ConnectionId).Returns(connectionId);
        return context;
    }
}

/// <summary>Server-console recovery and administrator resets, against a real (SQLite) database.</summary>
public class PasswordResetServiceTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly DbContextOptions<MiniCrmDbContext> _options;
    private readonly TenantContext _tenant = new();
    private readonly PasswordHasherService _hasher = new();
    private readonly Mock<IUserSessionValidator> _validator = new();
    private readonly Mock<IRealtimeConnectionTerminator> _realtime = new();

    private readonly Guid _ownerId = Guid.NewGuid();
    private readonly Guid _companyId = Guid.NewGuid();
    private readonly Guid _otherCompanyId = Guid.NewGuid();
    private readonly Guid _adminId = Guid.NewGuid();
    private readonly Guid _employeeId = Guid.NewGuid();
    private readonly Guid _sharedUserId = Guid.NewGuid();
    private readonly Guid _outsiderId = Guid.NewGuid();

    public PasswordResetServiceTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();
        _options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(_connection).Options;

        using var db = new MiniCrmDbContext(_options, _tenant);
        db.Database.EnsureCreated();
        db.Companies.AddRange(
            new Company { CompanyId = _companyId, CompanyName = "Unit Corp", CompanyCode = "UNIT", Status = CompanyStatus.Active },
            new Company { CompanyId = _otherCompanyId, CompanyName = "Other Corp", CompanyCode = "OTHR", Status = CompanyStatus.Active });
        db.Users.AddRange(
            NewUser(_ownerId, "owner@unit.test", isOwner: true),
            NewUser(_adminId, "admin@unit.test"),
            NewUser(_employeeId, "employee@unit.test"),
            NewUser(_sharedUserId, "shared@unit.test"),
            NewUser(_outsiderId, "outsider@unit.test"));
        db.CompanyUsers.AddRange(
            new CompanyUser { CompanyId = _companyId, UserId = _adminId, Role = CompanyRole.Admin },
            new CompanyUser { CompanyId = _companyId, UserId = _employeeId, Role = CompanyRole.Employee },
            new CompanyUser { CompanyId = _companyId, UserId = _sharedUserId, Role = CompanyRole.Employee },
            new CompanyUser { CompanyId = _otherCompanyId, UserId = _sharedUserId, Role = CompanyRole.Employee },
            new CompanyUser { CompanyId = _otherCompanyId, UserId = _outsiderId, Role = CompanyRole.Employee });
        db.RefreshTokens.Add(new RefreshToken
        {
            UserId = _ownerId,
            TokenHash = "owner-token-hash",
            ExpiresAt = DateTime.UtcNow.AddDays(1),
        });
        db.SaveChanges();
    }

    private User NewUser(Guid id, string email, bool isOwner = false) => new()
    {
        UserId = id,
        Email = email,
        FullName = email.Split('@')[0],
        PasswordHash = _hasher.HashPassword(new User(), "Original-Granite-Path-77"),
        IsPlatformOwner = isOwner,
        IsActive = true,
    };

    private (PasswordResetService Service, MiniCrmDbContext Db) CreateService()
    {
        var db = new MiniCrmDbContext(_options, _tenant);
        var revocation = new SessionRevocationService(db, _validator.Object, _realtime.Object);
        var audit = new SecurityAuditLog(db, Mock.Of<ILogger<SecurityAuditLog>>());
        return (new PasswordResetService(db, _tenant, _hasher, revocation, audit), db);
    }

    [Fact]
    public async Task BreakGlass_resets_owner_signs_out_everywhere_and_audits_without_the_password()
    {
        var (service, db) = CreateService();
        const string newPassword = "Harbor-Lantern-Quilt-6042";
        var stampBefore = (await db.Users.IgnoreQueryFilters().AsNoTracking().FirstAsync(u => u.UserId == _ownerId)).SecurityStamp;

        var email = await service.BreakGlassResetPlatformOwnerAsync(null, newPassword);

        Assert.Equal("owner@unit.test", email);
        using var verify = new MiniCrmDbContext(_options, _tenant);
        var owner = await verify.Users.IgnoreQueryFilters().FirstAsync(u => u.UserId == _ownerId);
        Assert.True(_hasher.VerifyPassword(owner, owner.PasswordHash, newPassword));
        Assert.NotEqual(stampBefore, owner.SecurityStamp);
        Assert.False(owner.MustChangePassword);
        Assert.All(await verify.RefreshTokens.IgnoreQueryFilters().Where(t => t.UserId == _ownerId).ToListAsync(),
            t => Assert.NotNull(t.RevokedAt));
        var audit = Assert.Single(await verify.SecurityAuditEvents.ToListAsync());
        Assert.Equal(SecurityEventType.PasswordResetBreakGlass, audit.EventType);
        Assert.DoesNotContain(newPassword, audit.Details ?? string.Empty);
        _validator.Verify(v => v.Invalidate(_ownerId), Times.Once);
        _realtime.Verify(r => r.DisconnectUser(_ownerId), Times.Once);
    }

    [Theory]
    [InlineData("Short-but-ok-1")]           // 14 chars: fine for others, too short for the Platform Owner
    [InlineData("password-password")]        // common
    public async Task BreakGlass_rejects_weak_passwords_and_changes_nothing(string weak)
    {
        var (service, _) = CreateService();
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.BreakGlassResetPlatformOwnerAsync(null, weak));

        using var verify = new MiniCrmDbContext(_options, _tenant);
        var owner = await verify.Users.IgnoreQueryFilters().FirstAsync(u => u.UserId == _ownerId);
        Assert.True(_hasher.VerifyPassword(owner, owner.PasswordHash, "Original-Granite-Path-77"));
    }

    [Fact]
    public async Task BreakGlass_with_unknown_email_fails()
    {
        var (service, _) = CreateService();
        await Assert.ThrowsAsync<KeyNotFoundException>(() =>
            service.BreakGlassResetPlatformOwnerAsync("admin@unit.test", "Harbor-Lantern-Quilt-6042"));
    }

    [Fact]
    public async Task Company_admin_reset_issues_one_time_password_and_forces_change()
    {
        _tenant.SetTenant(_companyId);
        var (service, _) = CreateService();

        var result = await service.ResetCompanyMemberPasswordAsync(_adminId, _employeeId, new("10.0.0.1", "unit"));

        using var verify = new MiniCrmDbContext(_options, _tenant);
        var employee = await verify.Users.IgnoreQueryFilters().FirstAsync(u => u.UserId == _employeeId);
        Assert.True(employee.MustChangePassword);
        Assert.True(_hasher.VerifyPassword(employee, employee.PasswordHash, result.TemporaryPassword));
        Assert.False(_hasher.VerifyPassword(employee, employee.PasswordHash, "Original-Granite-Path-77"));
        var audit = Assert.Single(await verify.SecurityAuditEvents.ToListAsync());
        Assert.Equal(SecurityEventType.PasswordResetByAdmin, audit.EventType);
        Assert.Equal(_adminId, audit.ActorUserId);
        Assert.DoesNotContain(result.TemporaryPassword, audit.Details ?? string.Empty);
    }

    [Fact]
    public async Task Company_admin_cannot_reset_self_outsiders_owner_or_multi_company_users()
    {
        _tenant.SetTenant(_companyId);
        var (service, _) = CreateService();
        var client = new MiniCRM.Application.Auth.Models.ClientInfo(null, null);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.ResetCompanyMemberPasswordAsync(_adminId, _adminId, client));
        await Assert.ThrowsAsync<KeyNotFoundException>(() => service.ResetCompanyMemberPasswordAsync(_adminId, _outsiderId, client));
        await Assert.ThrowsAsync<KeyNotFoundException>(() => service.ResetCompanyMemberPasswordAsync(_adminId, _ownerId, client));
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.ResetCompanyMemberPasswordAsync(_adminId, _sharedUserId, client));

        using var verify = new MiniCrmDbContext(_options, _tenant);
        Assert.Empty(await verify.SecurityAuditEvents.ToListAsync());
    }

    [Fact]
    public async Task Platform_owner_can_reset_only_company_admins()
    {
        var (service, _) = CreateService();
        var client = new MiniCRM.Application.Auth.Models.ClientInfo(null, null);

        var result = await service.ResetCompanyAdminPasswordAsync(_ownerId, _companyId, _adminId, client);
        Assert.Equal(_adminId, result.UserId);

        await Assert.ThrowsAsync<KeyNotFoundException>(() => service.ResetCompanyAdminPasswordAsync(_ownerId, _companyId, _employeeId, client));
        await Assert.ThrowsAsync<KeyNotFoundException>(() => service.ResetCompanyAdminPasswordAsync(_ownerId, _otherCompanyId, _adminId, client));
    }

    public void Dispose() => _connection.Dispose();
}
