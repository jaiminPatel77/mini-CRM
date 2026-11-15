namespace MiniCRM.Application.Auth.Models;

public record LoginRequest(string Email, string Password, Guid? CompanyId = null);

public record RefreshRequest(string RefreshToken);

public record AuthenticatedUserDto(
    Guid UserId,
    string FullName,
    string Email,
    string Role,
    Guid? CompanyId,
    string? CompanyName);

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

