using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using MiniCRM.Domain.Entities;
using MiniCRM.Infrastructure.Services;
using Xunit;

namespace MiniCRM.UnitTests;

public class JwtTokenServiceTests
{
    private readonly JwtTokenService _jwtService;
    private readonly string _secretKey = "TestSecretKeyForMiniCRMDesktopTestingOnly2026!MustBe32Bytes";
    private readonly string _issuer = "MiniCRM.Api.Test";
    private readonly string _audience = "MiniCRM.Desktop.Test";

    public JwtTokenServiceTests()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:SigningKey"] = _secretKey,
                ["Jwt:Issuer"] = _issuer,
                ["Jwt:Audience"] = _audience,
                ["Jwt:ExpiryMinutes"] = "15"
            })
            .Build();

        _jwtService = new JwtTokenService(config);
    }

    [Fact]
    public void GenerateAccessToken_ForCompanyAdmin_ShouldIncludeTenantAndRoleClaims()
    {
        var user = new User
        {
            UserId = Guid.NewGuid(),
            Email = "admin@alpha.com",
            FullName = "Alpha Admin"
        };
        var companyId = Guid.NewGuid();
        var companyName = "Alpha Corp";

        var tokenString = _jwtService.GenerateAccessToken(user, companyId, companyName, "CompanyAdmin");

        var handler = new JwtSecurityTokenHandler();
        var token = handler.ReadJwtToken(tokenString);

        Assert.Equal(_issuer, token.Issuer);
        Assert.Contains(token.Audiences, a => a == _audience);
        Assert.Equal(user.UserId.ToString(), token.Claims.First(c => c.Type == JwtRegisteredClaimNames.Sub).Value);
        Assert.Equal(user.Email, token.Claims.First(c => c.Type == JwtRegisteredClaimNames.Email).Value);
        Assert.Equal(user.FullName, token.Claims.First(c => c.Type == JwtRegisteredClaimNames.Name).Value);
        Assert.Equal("CompanyAdmin", token.Claims.First(c => c.Type == "role").Value);
        Assert.Equal(companyId.ToString(), token.Claims.First(c => c.Type == "company_id").Value);
        Assert.Equal(companyName, token.Claims.First(c => c.Type == "company_name").Value);
    }

    [Fact]
    public void GenerateAccessToken_ForPlatformOwner_ShouldNotIncludeCompanyIdClaim()
    {
        var user = new User
        {
            UserId = Guid.NewGuid(),
            Email = "platform.owner@minicrm.local",
            FullName = "Platform SuperAdmin",
            IsPlatformOwner = true
        };

        var tokenString = _jwtService.GenerateAccessToken(user, null, null, "PlatformOwner");

        var handler = new JwtSecurityTokenHandler();
        var token = handler.ReadJwtToken(tokenString);

        Assert.Equal("PlatformOwner", token.Claims.First(c => c.Type == "role").Value);
        Assert.DoesNotContain(token.Claims, c => c.Type == "company_id");
    }

    [Fact]
    public void GenerateAccessToken_LegacyKeyFallback_ShouldSucceed()
    {
        var legacyConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = _secretKey,
                ["Jwt:Issuer"] = _issuer,
                ["Jwt:Audience"] = _audience
            })
            .Build();

        var service = new JwtTokenService(legacyConfig);
        var user = new User { UserId = Guid.NewGuid(), Email = "user@test.com", FullName = "Test User" };

        var token = service.GenerateAccessToken(user, null, null, "Employee");
        Assert.False(string.IsNullOrWhiteSpace(token));
    }

    [Fact]
    public void GenerateAccessToken_MissingSigningKey_ThrowsInvalidOperationException()
    {
        var emptyConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>())
            .Build();

        var service = new JwtTokenService(emptyConfig);
        var user = new User { UserId = Guid.NewGuid(), Email = "user@test.com", FullName = "Test User" };

        var ex = Assert.Throws<InvalidOperationException>(() =>
            service.GenerateAccessToken(user, null, null, "Employee"));
        Assert.Contains("JWT signing key is not configured", ex.Message);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\t\n")]
    public void GenerateAccessToken_EmptyOrWhitespaceSigningKey_ThrowsInvalidOperationException(string invalidKey)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:SigningKey"] = invalidKey
            })
            .Build();

        var service = new JwtTokenService(config);
        var user = new User { UserId = Guid.NewGuid(), Email = "user@test.com", FullName = "Test User" };

        var ex = Assert.Throws<InvalidOperationException>(() =>
            service.GenerateAccessToken(user, null, null, "Employee"));
        Assert.Contains("JWT signing key is not configured", ex.Message);
    }

    [Theory]
    [InlineData("short")]
    [InlineData("1234567890123456789012345678901")] // 31 bytes
    public void GenerateAccessToken_KeyTooWeak_ThrowsInvalidOperationException(string weakKey)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:SigningKey"] = weakKey
            })
            .Build();

        var service = new JwtTokenService(config);
        var user = new User { UserId = Guid.NewGuid(), Email = "user@test.com", FullName = "Test User" };

        var ex = Assert.Throws<InvalidOperationException>(() =>
            service.GenerateAccessToken(user, null, null, "Employee"));
        Assert.Contains("too weak", ex.Message);
    }

    [Fact]
    public void GenerateAccessToken_ValidToken_SuccessfullyValidatedByTokenHandler()
    {
        var user = new User
        {
            UserId = Guid.NewGuid(),
            Email = "verifier@test.com",
            FullName = "Token Verifier"
        };
        var companyId = Guid.NewGuid();

        var tokenString = _jwtService.GenerateAccessToken(user, companyId, "Verified Corp", "CompanyAdmin");

        var tokenHandler = new JwtSecurityTokenHandler();
        var validationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_secretKey)),
            ValidateIssuer = true,
            ValidIssuer = _issuer,
            ValidateAudience = true,
            ValidAudience = _audience,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero
        };

        var principal = tokenHandler.ValidateToken(tokenString, validationParameters, out var validatedToken);

        Assert.NotNull(validatedToken);
        Assert.Equal(user.UserId.ToString(), principal.FindFirst(ClaimTypes.NameIdentifier)?.Value);
        Assert.Equal(user.Email, principal.FindFirst(ClaimTypes.Email)?.Value);
        Assert.Equal("CompanyAdmin", principal.FindFirst(ClaimTypes.Role)?.Value);
        Assert.Equal(companyId.ToString(), principal.FindFirst("company_id")?.Value);
    }
}
