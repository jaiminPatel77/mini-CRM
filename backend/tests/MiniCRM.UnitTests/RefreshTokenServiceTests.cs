using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;
using Xunit;

namespace MiniCRM.UnitTests;

public class RefreshTokenServiceTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly DbContextOptions<MiniCrmDbContext> _options;
    private readonly TenantContext _tenantContext;
    private readonly MiniCrmDbContext _dbContext;
    private readonly RefreshTokenService _tokenService;

    private readonly Guid _companyId = Guid.NewGuid();
    private readonly Guid _userId = Guid.NewGuid();

    public RefreshTokenServiceTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        _options = new DbContextOptionsBuilder<MiniCrmDbContext>()
            .UseSqlite(_connection)
            .Options;

        _tenantContext = new TenantContext();
        _dbContext = new MiniCrmDbContext(_options, _tenantContext);
        _dbContext.Database.EnsureCreated();

        // Seed Company and User
        var company = new Company
        {
            CompanyId = _companyId,
            CompanyName = "Test Logistics",
            CompanyCode = "TESTLOG",
            Status = CompanyStatus.Active
        };
        _dbContext.Companies.Add(company);

        var user = new User
        {
            UserId = _userId,
            FullName = "Test Employee",
            Email = "emp@test.local",
            PasswordHash = "hash123",
            IsActive = true
        };
        _dbContext.Users.Add(user);

        var companyUser = new CompanyUser
        {
            CompanyUserId = Guid.NewGuid(),
            CompanyId = _companyId,
            UserId = _userId,
            Role = CompanyRole.Employee,
            IsActive = true
        };
        _dbContext.CompanyUsers.Add(companyUser);

        _dbContext.SaveChanges();

        _tokenService = new RefreshTokenService(_dbContext);
    }

    [Fact]
    public async Task CreateAndValidateToken_ShouldSucceed()
    {
        var (rawToken, entity) = _tokenService.CreateRefreshToken(_userId, _companyId, "127.0.0.1");
        _dbContext.RefreshTokens.Add(entity);
        await _dbContext.SaveChangesAsync();

        var result = await _tokenService.ValidateTokenAsync(rawToken);

        Assert.True(result.Success);
        Assert.NotNull(result.User);
        Assert.Equal(_userId, result.User.UserId);
        Assert.Equal("Employee", result.Role);
    }

    [Fact]
    public async Task ValidateToken_WithExpiredToken_ShouldFail()
    {
        var (rawToken, entity) = _tokenService.CreateRefreshToken(_userId, _companyId, "127.0.0.1");
        entity.ExpiresAt = DateTime.UtcNow.AddMinutes(-5); // expired
        _dbContext.RefreshTokens.Add(entity);
        await _dbContext.SaveChangesAsync();

        var result = await _tokenService.ValidateTokenAsync(rawToken);

        Assert.False(result.Success);
        Assert.Contains("expired", result.Error, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task ValidateToken_WithTokenEndedByLogoutOrPasswordChange_FailsWithoutRevokingOtherSessions()
    {
        // A session ended on purpose (logout, password change) is not a theft signal: a stale device presenting it
        // must not sign out the user's other, newer sessions.
        var (endedRaw, ended) = _tokenService.CreateRefreshToken(_userId, _companyId, "127.0.0.1");
        var (_, current) = _tokenService.CreateRefreshToken(_userId, _companyId, "127.0.0.1");
        _dbContext.RefreshTokens.AddRange(ended, current);
        await _dbContext.SaveChangesAsync();
        await _tokenService.RevokeTokenAsync(ended, "Password changed");

        var result = await _tokenService.ValidateTokenAsync(endedRaw);

        Assert.False(result.Success);
        Assert.False(result.IsReuseDetected);
        Assert.Null((await _dbContext.RefreshTokens.FirstAsync(r => r.Id == current.Id)).RevokedAt);
    }

    [Fact]
    public async Task ValidateToken_WithReusedToken_ShouldDetectReuseAndRevokeAllSessions()
    {
        // 1. Create first token
        var (rawToken1, entity1) = _tokenService.CreateRefreshToken(_userId, _companyId, "127.0.0.1");
        _dbContext.RefreshTokens.Add(entity1);

        // 2. Create another active session for same user
        var (rawToken2, entity2) = _tokenService.CreateRefreshToken(_userId, _companyId, "127.0.0.1");
        _dbContext.RefreshTokens.Add(entity2);
        await _dbContext.SaveChangesAsync();

        // 3. Legitimate rotation of token1
        var (rotatedRaw, _) = _tokenService.CreateRefreshToken(_userId, _companyId, "127.0.0.1");
        await _tokenService.RotateTokenAsync(entity1, rotatedRaw, "127.0.0.1");

        // 4. Attacker attempts to replay old rawToken1
        var replayResult = await _tokenService.ValidateTokenAsync(rawToken1);

        Assert.False(replayResult.Success);
        Assert.True(replayResult.IsReuseDetected);
        Assert.Contains("reuse detected", replayResult.Error, StringComparison.OrdinalIgnoreCase);

        // 5. Verify all tokens for this user are now revoked
        var activeTokensCount = await _dbContext.RefreshTokens
            .CountAsync(r => r.UserId == _userId && r.RevokedAt == null);

        Assert.Equal(0, activeTokensCount);
    }

    [Fact]
    public async Task ValidateToken_WithDeactivatedUser_ShouldFail()
    {
        var (rawToken, entity) = _tokenService.CreateRefreshToken(_userId, _companyId, "127.0.0.1");
        _dbContext.RefreshTokens.Add(entity);

        var user = await _dbContext.Users.FindAsync(_userId);
        user!.IsActive = false;
        await _dbContext.SaveChangesAsync();

        var result = await _tokenService.ValidateTokenAsync(rawToken);

        Assert.False(result.Success);
        Assert.Contains("deactivated", result.Error, StringComparison.OrdinalIgnoreCase);
    }

    public void Dispose()
    {
        _dbContext.Dispose();
        _connection.Dispose();
    }
}

