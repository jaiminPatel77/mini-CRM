namespace MiniCRM.Application.Auth.Models;

public record LoginRequest(string Email, string Password, Guid? CompanyId = null);

public record RefreshRequest(string RefreshToken);

public record ChangePasswordRequest(string CurrentPassword, string NewPassword);

/// <summary>Where a request came from, for the security audit log.</summary>
public record ClientInfo(string? IpAddress, string? UserAgent)
{
    public static readonly ClientInfo Unknown = new(null, null);
}

public record AuthenticatedUserDto(
    Guid UserId,
    string FullName,
    string Email,
    string Role,
    Guid? CompanyId,
    string? CompanyName,
    // True after an administrator reset: the app must ask for a new password before anything else.
    bool MustChangePassword = false,
    // The previous successful sign-in (filled on login only), so users can spot misuse.
    DateTime? LastSignInAt = null,
    string? LastSignInIp = null);

public record AuthResult(
    bool Success,
    string? Error = null,
    string? AccessToken = null,
    string? RefreshToken = null,
    AuthenticatedUserDto? User = null)
{
    public static AuthResult Failed(string error) => new(false, Error: error);
    public static AuthResult Succeeded(string accessToken, string refreshToken, AuthenticatedUserDto user) =>
        new(true, AccessToken: accessToken, RefreshToken: refreshToken, User: user);
}

/// <summary>
/// Result of an administrator password reset. The temporary password is returned exactly once to the
/// administrator who performed the reset and is never stored or logged in plain text.
/// </summary>
public record PasswordResetResult(Guid UserId, string FullName, string Email, string TemporaryPassword);

/// <summary>A company administrator, as listed to the Platform Owner for password resets.</summary>
public record CompanyAdminDto(Guid UserId, string FullName, string Email, bool IsActive, bool MustChangePassword);
