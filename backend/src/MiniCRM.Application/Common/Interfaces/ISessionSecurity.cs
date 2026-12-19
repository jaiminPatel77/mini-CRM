using MiniCRM.Application.Auth.Models;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Application.Common.Interfaces;

/// <summary>Checks, per request, that an access token still belongs to a live session (security stamp + active user).</summary>
public interface IUserSessionValidator
{
    Task<bool> IsSessionValidAsync(Guid userId, string securityStamp, CancellationToken ct = default);

    /// <summary>Drops any cached state for the user so the next request re-reads it.</summary>
    void Invalidate(Guid userId);
}

/// <summary>Closes a user's open real-time (SignalR) connections. The API host provides the real implementation.</summary>
public interface IRealtimeConnectionTerminator
{
    void DisconnectUser(Guid userId);
}

/// <summary>Signs a user out everywhere: new security stamp, refresh tokens revoked, real-time connections closed.</summary>
public interface ISessionRevocationService
{
    /// <summary>
    /// Rotates the user's security stamp and revokes every active refresh token, then saves all pending changes on the
    /// same unit of work (so the caller's own changes, e.g. a new password hash and an audit event, commit together),
    /// and finally closes the user's real-time connections.
    /// </summary>
    Task RevokeAllSessionsAndSaveAsync(User user, string reason, CancellationToken ct = default);
}

/// <summary>Administrator-initiated password resets and the server-only Platform Owner recovery.</summary>
public interface IPasswordResetService
{
    /// <summary>Company Admin resets a member of the admin's own (current) company.</summary>
    Task<PasswordResetResult> ResetCompanyMemberPasswordAsync(
        Guid actorUserId, Guid targetUserId, ClientInfo client, CancellationToken ct = default);

    /// <summary>Platform Owner resets an administrator of the given company.</summary>
    Task<PasswordResetResult> ResetCompanyAdminPasswordAsync(
        Guid actorUserId, Guid companyId, Guid targetUserId, ClientInfo client, CancellationToken ct = default);

    /// <summary>Platform Owner: the administrators of a company (for choosing whose password to reset).</summary>
    Task<IReadOnlyList<CompanyAdminDto>> GetCompanyAdminsAsync(Guid companyId, CancellationToken ct = default);

    /// <summary>
    /// Server-only break-glass reset of a Platform Owner password (run from the server console, never over HTTP).
    /// Returns the email of the account that was reset.
    /// </summary>
    Task<string> BreakGlassResetPlatformOwnerAsync(string? email, string newPassword, CancellationToken ct = default);
}
