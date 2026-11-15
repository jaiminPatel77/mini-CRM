using MiniCRM.Domain.Entities;

namespace MiniCRM.Application.Common.Interfaces;

public record RefreshTokenValidationResult(
    bool Success,
    bool IsReuseDetected = false,
    string? Error = null,
    RefreshToken? TokenEntity = null,
    User? User = null,
    Company? Company = null,
    string? Role = null);

public interface IRefreshTokenService
{
    (string RawToken, RefreshToken Entity) CreateRefreshToken(Guid userId, Guid? companyId, string? ipAddress);
    string HashToken(string rawToken);
    Task<RefreshTokenValidationResult> ValidateTokenAsync(string rawToken, CancellationToken ct = default);
    Task<RefreshToken> RotateTokenAsync(RefreshToken oldToken, string newRawToken, string? ipAddress, CancellationToken ct = default);
    Task RevokeTokenAsync(RefreshToken token, string reason, CancellationToken ct = default);
    Task RevokeAllUserTokensAsync(Guid userId, string reason, CancellationToken ct = default);
}

