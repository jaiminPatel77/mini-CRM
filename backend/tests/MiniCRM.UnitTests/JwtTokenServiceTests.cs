using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.Extensions.Configuration;
using MiniCRM.Domain.Entities;
using MiniCRM.Infrastructure.Services;
using Xunit;

namespace MiniCRM.UnitTests;

public class JwtTokenServiceTests
{
    private readonly JwtTokenService _jwtService;
    private readonly string _secretKey = "TestSecretKeyForMiniCRMDesktopTestingOnly2026!";

    public JwtTokenServiceTests()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = _secretKey,
                ["Jwt:Issuer"] = "MiniCRM.Api.Test",
                ["Jwt:Audience"] = "MiniCRM.Desktop.Test",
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

        Assert.Equal("MiniCRM.Api.Test", token.Issuer);
        Assert.Contains(token.Audiences, a => a == "MiniCRM.Desktop.Test");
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
}
