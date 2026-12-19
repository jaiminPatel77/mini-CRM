using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MiniCRM.Application.Auth.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

/// <summary>
/// Validates the security stamp carried by an access token against the database, with a short in-memory cache
/// (invalidated immediately when this server changes the stamp) so it costs at most one query per user per 30 s.
/// </summary>
public sealed class UserSessionValidator : IUserSessionValidator
{
    private static readonly TimeSpan CacheDuration = TimeSpan.FromSeconds(30);

    private readonly IMemoryCache _cache;
    private readonly IServiceScopeFactory _scopeFactory;

    public UserSessionValidator(IMemoryCache cache, IServiceScopeFactory scopeFactory)
    {
        _cache = cache;
        _scopeFactory = scopeFactory;
    }

    private sealed record SessionState(Guid SecurityStamp, bool IsActive);

    private static string Key(Guid userId) => $"session-state:{userId:N}";

    public async Task<bool> IsSessionValidAsync(Guid userId, string securityStamp, CancellationToken ct = default)
    {
        if (!Guid.TryParse(securityStamp, out var stamp))
        {
            return false;
        }

        if (!_cache.TryGetValue(Key(userId), out SessionState? state) || state == null)
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();
            state = await db.Users
                .IgnoreQueryFilters()
                .AsNoTracking()
                .Where(u => u.UserId == userId)
                .Select(u => new SessionState(u.SecurityStamp, u.IsActive))
                .FirstOrDefaultAsync(ct);

            if (state == null)
            {
                return false;
            }

            _cache.Set(Key(userId), state, CacheDuration);
        }

        return state.IsActive && state.SecurityStamp == stamp;
    }

    public void Invalidate(Guid userId) => _cache.Remove(Key(userId));
}

/// <summary>Default when no real-time host is present (tests, tools).</summary>
public sealed class NoOpRealtimeConnectionTerminator : IRealtimeConnectionTerminator
{
    public void DisconnectUser(Guid userId)
    {
    }
}

public sealed class SessionRevocationService : ISessionRevocationService
{
    private readonly MiniCrmDbContext _dbContext;
    private readonly IUserSessionValidator _sessionValidator;
    private readonly IRealtimeConnectionTerminator _realtime;

    public SessionRevocationService(
        MiniCrmDbContext dbContext,
        IUserSessionValidator sessionValidator,
        IRealtimeConnectionTerminator realtime)
    {
        _dbContext = dbContext;
        _sessionValidator = sessionValidator;
        _realtime = realtime;
    }

    public async Task RevokeAllSessionsAndSaveAsync(User user, string reason, CancellationToken ct = default)
    {
        user.RotateSecurityStamp();

        var now = DateTime.UtcNow;
        var activeTokens = await _dbContext.RefreshTokens
            .IgnoreQueryFilters()
            .Where(r => r.UserId == user.UserId && r.RevokedAt == null)
            .ToListAsync(ct);

        foreach (var token in activeTokens)
        {
            token.RevokedAt = now;
            token.RevokedReason = reason;
        }

        await _dbContext.SaveChangesAsync(ct);

        // Only after the commit: drop the cached stamp so old access tokens fail on their very next request,
        // and close open SignalR connections (they were authenticated once, at connect time).
        _sessionValidator.Invalidate(user.UserId);
        _realtime.DisconnectUser(user.UserId);
    }
}

/// <summary>
/// Writes security events to the SecurityAuditEvents table (saved with the caller's unit of work) and to the
/// structured log for alerting. Never receives or writes passwords or tokens.
/// </summary>
public sealed class SecurityAuditLog
{
    private readonly MiniCrmDbContext _dbContext;
    private readonly ILogger<SecurityAuditLog> _logger;

    public SecurityAuditLog(MiniCrmDbContext dbContext, ILogger<SecurityAuditLog> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public void Record(
        SecurityEventType type,
        ClientInfo client,
        Guid? userId = null,
        string? email = null,
        Guid? companyId = null,
        Guid? actorUserId = null,
        string? details = null)
    {
        _dbContext.SecurityAuditEvents.Add(new SecurityAuditEvent
        {
            EventType = type,
            UserId = userId,
            ActorUserId = actorUserId,
            CompanyId = companyId,
            Email = Truncate(email?.Trim().ToLowerInvariant(), 256),
            IpAddress = Truncate(client.IpAddress, 100),
            UserAgent = Truncate(client.UserAgent, 256),
            Details = Truncate(details, 500),
            CreatedAt = DateTime.UtcNow,
        });

        var level = type is SecurityEventType.LoginSucceeded or SecurityEventType.PasswordChanged
            ? LogLevel.Information
            : LogLevel.Warning;
        _logger.Log(level,
            "Security event {SecurityEvent}: user {UserId} actor {ActorUserId} company {CompanyId} ip {IpAddress} {Details}",
            type, userId, actorUserId, companyId, client.IpAddress, details);
    }

    private static string? Truncate(string? value, int max) =>
        value == null ? null : value.Length <= max ? value : value[..max];
}
