using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class RefreshTokenService : IRefreshTokenService
{
    private readonly MiniCrmDbContext _dbContext;

    public RefreshTokenService(MiniCrmDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public (string RawToken, RefreshToken Entity) CreateRefreshToken(Guid userId, Guid? companyId, string? ipAddress)
    {
        var randomBytes = new byte[64];
        using var rng = RandomNumberGenerator.Create();
        rng.GetBytes(randomBytes);
        var rawToken = Convert.ToBase64String(randomBytes);

        var entity = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            CompanyId = companyId,
            TokenHash = HashToken(rawToken),
            ExpiresAt = DateTime.UtcNow.AddDays(14),
            CreatedByIp = ipAddress,
            CreatedAt = DateTime.UtcNow
        };

        return (rawToken, entity);
    }

    public string HashToken(string rawToken)
    {
        var bytes = Encoding.UTF8.GetBytes(rawToken);
        var hashBytes = SHA256.HashData(bytes);
        return Convert.ToHexString(hashBytes);
    }

    public async Task<RefreshTokenValidationResult> ValidateTokenAsync(string rawToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rawToken))
        {
            return new RefreshTokenValidationResult(false, Error: "Refresh token is missing.");
        }

        var hash = HashToken(rawToken);

        var token = await _dbContext.RefreshTokens
            .IgnoreQueryFilters()
            .Include(r => r.User)
                .ThenInclude(u => u.CompanyUsers)
                .ThenInclude(cu => cu.Company)
            .Include(r => r.Company)
            .FirstOrDefaultAsync(r => r.TokenHash == hash, ct);

        if (token == null)
        {
            return new RefreshTokenValidationResult(false, Error: "Invalid refresh token.");
        }

        // A token that was ended on purpose (logout, password change/reset, deactivation) is simply dead. Treating it
        // as theft would let any stale device (e.g. a phone still open after a password change) sign out the session
        // that was just created on the device that changed the password.
        if (token.IsRevoked && token.ReplacedByTokenId == null)
        {
            return new RefreshTokenValidationResult(false, Error: "This session has ended. Please sign in again.");
        }

        // Reuse detection: a token that was already rotated (exchanged for a newer one) is being replayed, so one
        // copy of it is in someone else's hands. Revoke everything for this user.
        if (token.IsRevoked)
        {
            await RevokeAllUserTokensAsync(token.UserId, "Compromised refresh token reuse detected", ct);
            return new RefreshTokenValidationResult(
                false,
                IsReuseDetected: true,
                Error: "Refresh token reuse detected. All active sessions have been invalidated for security.");
        }

        if (token.IsExpired)
        {
            return new RefreshTokenValidationResult(false, Error: "Refresh token has expired.");
        }

        if (!token.User.IsActive)
        {
            return new RefreshTokenValidationResult(false, Error: "User account is deactivated.");
        }

        string role;
        if (token.User.IsPlatformOwner && !token.CompanyId.HasValue)
        {
            role = "PlatformOwner";
        }
        else if (token.CompanyId.HasValue)
        {
            var membership = token.User.CompanyUsers
                .FirstOrDefault(cu => cu.CompanyId == token.CompanyId.Value);

            if (membership == null || !membership.IsActive)
            {
                return new RefreshTokenValidationResult(false, Error: "Company membership is inactive or removed.");
            }

            if (membership.Company == null || membership.Company.Status != CompanyStatus.Active)
            {
                return new RefreshTokenValidationResult(false, Error: "Company account is inactive.");
            }

            role = membership.Role == CompanyRole.Admin ? "CompanyAdmin" : "Employee";
        }
        else
        {
            return new RefreshTokenValidationResult(false, Error: "Session has no valid company association.");
        }

        return new RefreshTokenValidationResult(
            true,
            TokenEntity: token,
            User: token.User,
            Company: token.Company,
            Role: role);
    }

    public async Task<RefreshToken> RotateTokenAsync(
        RefreshToken oldToken,
        string newRawToken,
        string? ipAddress,
        CancellationToken ct = default)
    {
        var newEntity = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = oldToken.UserId,
            CompanyId = oldToken.CompanyId,
            TokenHash = HashToken(newRawToken),
            ExpiresAt = DateTime.UtcNow.AddDays(14),
            CreatedByIp = ipAddress,
            CreatedAt = DateTime.UtcNow
        };

        oldToken.RevokedAt = DateTime.UtcNow;
        oldToken.RevokedReason = "Rotated";
        oldToken.ReplacedByTokenId = newEntity.Id;

        _dbContext.RefreshTokens.Add(newEntity);
        await _dbContext.SaveChangesAsync(ct);

        return newEntity;
    }

    public async Task RevokeTokenAsync(RefreshToken token, string reason, CancellationToken ct = default)
    {
        token.RevokedAt = DateTime.UtcNow;
        token.RevokedReason = reason;
        await _dbContext.SaveChangesAsync(ct);
    }

    public async Task RevokeAllUserTokensAsync(Guid userId, string reason, CancellationToken ct = default)
    {
        var activeTokens = await _dbContext.RefreshTokens
            .IgnoreQueryFilters()
            .Where(r => r.UserId == userId && r.RevokedAt == null && r.ExpiresAt > DateTime.UtcNow)
            .ToListAsync(ct);

        var now = DateTime.UtcNow;
        foreach (var token in activeTokens)
        {
            token.RevokedAt = now;
            token.RevokedReason = reason;
        }

        await _dbContext.SaveChangesAsync(ct);
    }
}
