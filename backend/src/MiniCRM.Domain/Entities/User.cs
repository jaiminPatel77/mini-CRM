using MiniCRM.Domain.Common;

namespace MiniCRM.Domain.Entities;

public class User : BaseEntity
{
    public Guid UserId { get; set; } = Guid.NewGuid();
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public bool IsPlatformOwner { get; set; } = false;

    /// <summary>
    /// Changes whenever the user's credentials or access change (password change/reset, deactivation).
    /// Every access token carries the stamp it was issued with; a token with an old stamp is rejected,
    /// so those events sign the user out everywhere immediately instead of after the token's lifetime.
    /// </summary>
    public Guid SecurityStamp { get; set; } = Guid.NewGuid();

    /// <summary>Set by an administrator reset: the user must choose a new password before doing anything else.</summary>
    public bool MustChangePassword { get; set; }

    public DateTime? PasswordChangedAt { get; set; }

    /// <summary>Consecutive failed sign-in attempts; reset on a successful sign-in.</summary>
    public int FailedLoginCount { get; set; }

    /// <summary>While in the future, sign-in is refused for this account (temporary, growing back-off).</summary>
    public DateTime? LockoutEndUtc { get; set; }

    public ICollection<CompanyUser> CompanyUsers { get; set; } = new List<CompanyUser>();
    public ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();

    /// <summary>Marks a credential/access change: rotates the stamp so existing access tokens stop working.</summary>
    public void RotateSecurityStamp()
    {
        SecurityStamp = Guid.NewGuid();
        UpdatedAt = DateTime.UtcNow;
    }
}
