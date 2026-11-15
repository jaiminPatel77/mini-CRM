using MiniCRM.Domain.Entities;
using MiniCRM.Infrastructure.Services;
using Xunit;

namespace MiniCRM.UnitTests;

public class PasswordHasherServiceTests
{
    private readonly PasswordHasherService _hasher = new();
    private readonly User _testUser = new()
    {
        UserId = Guid.NewGuid(),
        Email = "test@minicrm.local",
        FullName = "Test User"
    };

    [Fact]
    public void HashPassword_ShouldGenerateNonEmptyHash()
    {
        var password = "SecurePassword123!";
        var hash = _hasher.HashPassword(_testUser, password);

        Assert.False(string.IsNullOrWhiteSpace(hash));
        Assert.NotEqual(password, hash);
    }

    [Fact]
    public void VerifyPassword_WithCorrectPassword_ShouldReturnTrue()
    {
        var password = "SecurePassword123!";
        var hash = _hasher.HashPassword(_testUser, password);

        var isValid = _hasher.VerifyPassword(_testUser, hash, password);

        Assert.True(isValid);
    }

    [Fact]
    public void VerifyPassword_WithWrongPassword_ShouldReturnFalse()
    {
        var password = "SecurePassword123!";
        var hash = _hasher.HashPassword(_testUser, password);

        var isValid = _hasher.VerifyPassword(_testUser, hash, "WrongPassword!");

        Assert.False(isValid);
    }
}

