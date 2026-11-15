using MiniCRM.Application.Auth.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface IAuthService
{
    Task<AuthResult> LoginAsync(LoginRequest request, string? ipAddress, CancellationToken ct = default);
    Task<AuthResult> RefreshTokenAsync(RefreshRequest request, string? ipAddress, CancellationToken ct = default);
    Task<bool> LogoutAsync(string rawRefreshToken, CancellationToken ct = default);
    Task<AuthenticatedUserDto?> GetCurrentUserProfileAsync(Guid userId, Guid? companyId, CancellationToken ct = default);
}

