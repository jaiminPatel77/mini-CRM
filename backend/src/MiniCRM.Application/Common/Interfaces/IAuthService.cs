using MiniCRM.Application.Auth.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface IAuthService
{
    Task<AuthResult> LoginAsync(LoginRequest request, string? ipAddress, CancellationToken ct = default);
    Task<AuthResult> LoginAsync(LoginRequest request, ClientInfo client, CancellationToken ct = default);
    Task<AuthResult> RefreshTokenAsync(RefreshRequest request, string? ipAddress, CancellationToken ct = default);
    Task<bool> LogoutAsync(string rawRefreshToken, CancellationToken ct = default);
    Task<AuthenticatedUserDto?> GetCurrentUserProfileAsync(Guid userId, Guid? companyId, CancellationToken ct = default);

    /// <summary>
    /// Changes the signed-in user's password after verifying the current one. Signs the user out everywhere
    /// else and returns a fresh session for the calling device.
    /// </summary>
    Task<AuthResult> ChangePasswordAsync(
        Guid userId,
        Guid? companyId,
        ChangePasswordRequest request,
        ClientInfo client,
        CancellationToken ct = default);
}
