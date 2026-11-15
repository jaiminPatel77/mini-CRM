using System.Security.Claims;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;
using MiniCRM.Api.Hubs;
using MiniCRM.Application.Common.Interfaces;
using Moq;
using Xunit;

namespace MiniCRM.UnitTests;

public class CrmHubTests
{
    private readonly Mock<ILogger<CrmHub>> _mockLogger = new();
    private readonly Mock<HubCallerContext> _mockContext = new();
    private readonly Mock<IGroupManager> _mockGroups = new();

    [Fact]
    public void GetCompanyGroupName_ReturnsFormattedString()
    {
        var companyId = Guid.Parse("11111111-2222-3333-4444-555555555555");
        var group = CrmHub.GetCompanyGroupName(companyId);

        Assert.Equal("company_11111111222233334444555555555555", group);
    }

    [Fact]
    public async Task OnConnectedAsync_WithValidCompanyClaim_AddsConnectionToTenantGroup()
    {
        var companyId = Guid.NewGuid();
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new Claim("company_id", companyId.ToString()),
            new Claim(ClaimTypes.Role, "CompanyAdmin")
        };
        var identity = new ClaimsIdentity(claims, "TestAuth");
        var principal = new ClaimsPrincipal(identity);

        _mockContext.Setup(c => c.User).Returns(principal);
        _mockContext.Setup(c => c.ConnectionId).Returns("conn-123");

        var hub = new CrmHub(_mockLogger.Object)
        {
            Context = _mockContext.Object,
            Groups = _mockGroups.Object
        };

        await hub.OnConnectedAsync();

        var expectedGroup = CrmHub.GetCompanyGroupName(companyId);
        _mockGroups.Verify(g => g.AddToGroupAsync("conn-123", expectedGroup, default), Times.Once);
        _mockContext.Verify(c => c.Abort(), Times.Never);
    }

    [Fact]
    public async Task OnConnectedAsync_WithoutCompanyClaim_AbortsConnection()
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new Claim(ClaimTypes.Role, "PlatformOwner")
            // Note: No company_id claim
        };
        var identity = new ClaimsIdentity(claims, "TestAuth");
        var principal = new ClaimsPrincipal(identity);

        _mockContext.Setup(c => c.User).Returns(principal);
        _mockContext.Setup(c => c.ConnectionId).Returns("conn-unauthorized");

        var hub = new CrmHub(_mockLogger.Object)
        {
            Context = _mockContext.Object,
            Groups = _mockGroups.Object
        };

        await hub.OnConnectedAsync();

        _mockContext.Verify(c => c.Abort(), Times.Once);
        _mockGroups.Verify(g => g.AddToGroupAsync(It.IsAny<string>(), It.IsAny<string>(), default), Times.Never);
    }
}

