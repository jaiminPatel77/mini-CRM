using MiniCRM.Application.Common.Models;
using MiniCRM.Domain.Common;

namespace MiniCRM.UnitTests;

public class AppVersionResponseTests
{
    private class TestEntity : BaseEntity { }

    [Fact]
    public void AppVersionResponse_SetsPropertiesCorrectly()
    {
        var now = DateTime.UtcNow;
        var response = new AppVersionResponse("1.0.0", "0.1.0", now, "Development");

        Assert.Equal("1.0.0", response.ApiVersion);
        Assert.Equal("0.1.0", response.MinClientVersion);
        Assert.Equal(now, response.ServerTimeUtc);
        Assert.Equal("Development", response.Environment);
    }

    [Fact]
    public void BaseEntity_DefaultsCreatedAtToUtcNow()
    {
        var before = DateTime.UtcNow;
        var entity = new TestEntity();
        var after = DateTime.UtcNow;

        Assert.True(entity.CreatedAt >= before && entity.CreatedAt <= after);
        Assert.Null(entity.UpdatedAt);
    }
}

