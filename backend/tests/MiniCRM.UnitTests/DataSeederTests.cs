using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;
using Moq;
using Xunit;

namespace MiniCRM.UnitTests;

public class DataSeederTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly MiniCrmDbContext _dbContext;
    private readonly PasswordHasherService _passwordHasher;
    private readonly Mock<ITenantContext> _tenantMock;

    public DataSeederTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<MiniCrmDbContext>()
            .UseSqlite(_connection)
            .Options;

        _tenantMock = new Mock<ITenantContext>();
        _dbContext = new MiniCrmDbContext(options, _tenantMock.Object);
        _dbContext.Database.EnsureCreated();
        _passwordHasher = new PasswordHasherService();
    }

    [Fact]
    public async Task SeedAsync_ExistingPlatformOwner_EmptyPassword_PreservesPasswordAndDoesNotDuplicate()
    {
        // 1. Arrange: Existing Platform Owner with existing hash in DB
        var existingEmail = "platform.owner@minicrm.local";
        var existingHash = "ExistingPbkdf2HashString12345";
        var initialUser = new User
        {
            UserId = Guid.NewGuid(),
            FullName = "Platform Administrator",
            Email = existingEmail,
            PasswordHash = existingHash,
            IsPlatformOwner = true,
            IsActive = true,
            CreatedAt = DateTime.UtcNow.AddDays(-1)
        };
        _dbContext.Users.Add(initialUser);
        await _dbContext.SaveChangesAsync();

        // Configure environment with empty PlatformOwner:Password in Production
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ASPNETCORE_ENVIRONMENT"] = "Production",
                ["PlatformOwner:Email"] = existingEmail,
                ["PlatformOwner:Password"] = "",
                ["PlatformOwner:FullName"] = "Platform Administrator",
                ["SeedDemoFixtures"] = "false"
            })
            .Build();

        var seeder = new DataSeeder(
            _dbContext,
            _passwordHasher,
            config,
            NullLogger<DataSeeder>.Instance);

        // 2. Act: Run seeder (simulating restart after password cleared)
        await seeder.SeedAsync();

        // 3. Assert: Existing user preserved, hash untouched, no duplicate created, no demo fixtures
        var users = await _dbContext.Users.ToListAsync();
        Assert.Single(users);

        var user = users[0];
        Assert.Equal(existingEmail, user.Email);
        Assert.Equal(existingHash, user.PasswordHash);
        Assert.True(user.IsPlatformOwner);
        Assert.True(user.IsActive);

        var companies = await _dbContext.Companies.ToListAsync();
        Assert.Empty(companies);
    }

    [Fact]
    public async Task SeedAsync_ExistingPlatformOwner_NullPassword_PreservesPassword()
    {
        var existingEmail = "admin@enterprise.com";
        var existingHash = "SecretExistingHash999";
        var initialUser = new User
        {
            UserId = Guid.NewGuid(),
            FullName = "Enterprise Admin",
            Email = existingEmail,
            PasswordHash = existingHash,
            IsPlatformOwner = true,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };
        _dbContext.Users.Add(initialUser);
        await _dbContext.SaveChangesAsync();

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ASPNETCORE_ENVIRONMENT"] = "Production",
                ["PlatformOwner:Email"] = existingEmail,
                ["PlatformOwner:Password"] = null,
                ["SeedDemoFixtures"] = "false"
            })
            .Build();

        var seeder = new DataSeeder(
            _dbContext,
            _passwordHasher,
            config,
            NullLogger<DataSeeder>.Instance);

        await seeder.SeedAsync();

        var user = await _dbContext.Users.SingleAsync(u => u.Email == existingEmail);
        Assert.Equal(existingHash, user.PasswordHash);
    }

    [Fact]
    public async Task SeedAsync_Production_SeedDemoFixturesFalse_SkipsAllDemoFixtures()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ASPNETCORE_ENVIRONMENT"] = "Production",
                ["PlatformOwner:Email"] = "",
                ["PlatformOwner:Password"] = "",
                ["SeedDemoFixtures"] = "false"
            })
            .Build();

        var seeder = new DataSeeder(
            _dbContext,
            _passwordHasher,
            config,
            NullLogger<DataSeeder>.Instance);

        await seeder.SeedAsync();

        Assert.Empty(await _dbContext.Users.ToListAsync());
        Assert.Empty(await _dbContext.Companies.ToListAsync());
    }

    public void Dispose()
    {
        _dbContext.Dispose();
        _connection.Dispose();
    }
}
