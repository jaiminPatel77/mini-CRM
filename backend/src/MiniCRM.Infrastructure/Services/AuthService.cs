using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using MiniCRM.Application.Auth.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Common.Security;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class AuthService : IAuthService
{
    /// <summary>
    /// One message for every failed sign-in (unknown email, wrong password, temporarily locked), so responses never
    /// reveal whether an account exists or is locked (OWASP).
    /// </summary>
    public const string InvalidCredentialsMessage =
        "Invalid email or password. After several failed attempts, sign-in is paused for a few minutes.";

    private readonly MiniCrmDbContext _dbContext;
    private readonly IPasswordHasherService _passwordHasher;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly IRefreshTokenService _refreshTokenService;
    private readonly ISessionRevocationService? _sessionRevocation;
    private readonly SecurityAuditLog? _audit;
    private readonly LockoutOptions _lockout;

    // Hash of a random value, verified when the email is unknown so both paths cost the same time.
    // Static: this service is created per request, and hashing again each time would itself make unknown
    // emails measurably slower.
    private static string? s_dummyHash;

    public AuthService(
        MiniCrmDbContext dbContext,
        IPasswordHasherService passwordHasher,
        IJwtTokenService jwtTokenService,
        IRefreshTokenService refreshTokenService,
        ISessionRevocationService? sessionRevocation = null,
        SecurityAuditLog? audit = null,
        IConfiguration? configuration = null)
    {
        _dbContext = dbContext;
        _passwordHasher = passwordHasher;
        _jwtTokenService = jwtTokenService;
        _refreshTokenService = refreshTokenService;
        _sessionRevocation = sessionRevocation;
        _audit = audit;
        _lockout = LockoutOptions.From(configuration);
        s_dummyHash ??= _passwordHasher.HashPassword(new User(), Guid.NewGuid().ToString());
    }

    public Task<AuthResult> LoginAsync(LoginRequest request, string? ipAddress, CancellationToken ct = default) =>
        LoginAsync(request, new ClientInfo(ipAddress, null), ct);

    public async Task<AuthResult> LoginAsync(LoginRequest request, ClientInfo client, CancellationToken ct = default)
    {
        var normalizedEmail = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
        var password = request.Password ?? string.Empty;

        var user = await _dbContext.Users
            .IgnoreQueryFilters()
            .Include(u => u.CompanyUsers)
                .ThenInclude(cu => cu.Company)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct);

        if (user == null)
        {
            // Same cost as a real verification: response time must not reveal whether the email exists.
            _passwordHasher.VerifyPassword(new User(), s_dummyHash!, password);
            _audit?.Record(SecurityEventType.LoginFailed, client, email: normalizedEmail, details: "Unknown email");
            await _dbContext.SaveChangesAsync(ct);
            return AuthResult.Failed(InvalidCredentialsMessage);
        }

        var now = DateTime.UtcNow;
        if (user.LockoutEndUtc.HasValue && user.LockoutEndUtc.Value > now)
        {
            // Still pay for a verification so a locked account answers like any other failure.
            _passwordHasher.VerifyPassword(user, user.PasswordHash, password);
            _audit?.Record(SecurityEventType.LoginBlockedLockedOut, client, user.UserId, normalizedEmail,
                details: $"Locked until {user.LockoutEndUtc.Value:O}");
            await _dbContext.SaveChangesAsync(ct);
            return AuthResult.Failed(InvalidCredentialsMessage);
        }

        if (!_passwordHasher.VerifyPassword(user, user.PasswordHash, password))
        {
            user.FailedLoginCount++;
            var lockedFor = _lockout.LockoutFor(user.FailedLoginCount);
            if (lockedFor.HasValue)
            {
                user.LockoutEndUtc = now.Add(lockedFor.Value);
                _audit?.Record(SecurityEventType.AccountLockedOut, client, user.UserId, normalizedEmail,
                    details: $"{user.FailedLoginCount} consecutive failures; paused {lockedFor.Value.TotalMinutes:0} min");
            }
            else
            {
                _audit?.Record(SecurityEventType.LoginFailed, client, user.UserId, normalizedEmail,
                    details: $"Wrong password ({user.FailedLoginCount} consecutive)");
            }

            await _dbContext.SaveChangesAsync(ct);
            return AuthResult.Failed(InvalidCredentialsMessage);
        }

        // Correct password from here on: the messages below are only shown to someone who knows the password.
        if (!user.IsActive)
        {
            return AuthResult.Failed("User account is deactivated. Contact your administrator.");
        }

        var session = ResolveSession(user, request.CompanyId);
        if (session.Error != null)
        {
            return AuthResult.Failed(session.Error);
        }

        // Previous successful sign-in, shown to the user so they can spot someone else using the account.
        var previous = await _dbContext.SecurityAuditEvents
            .AsNoTracking()
            .Where(e => e.UserId == user.UserId && e.EventType == SecurityEventType.LoginSucceeded)
            .OrderByDescending(e => e.CreatedAt)
            .Select(e => new { e.CreatedAt, e.IpAddress })
            .FirstOrDefaultAsync(ct);

        user.FailedLoginCount = 0;
        user.LockoutEndUtc = null;
        _audit?.Record(SecurityEventType.LoginSucceeded, client, user.UserId, normalizedEmail, session.CompanyId);

        var accessToken = _jwtTokenService.GenerateAccessToken(user, session.CompanyId, session.CompanyName, session.Role!);
        var (rawRefreshToken, tokenEntity) = _refreshTokenService.CreateRefreshToken(user.UserId, session.CompanyId, client.IpAddress);

        _dbContext.RefreshTokens.Add(tokenEntity);
        await _dbContext.SaveChangesAsync(ct);

        var userDto = new AuthenticatedUserDto(
            user.UserId,
            user.FullName,
            user.Email,
            session.Role!,
            session.CompanyId,
            session.CompanyName,
            user.MustChangePassword,
            previous?.CreatedAt,
            previous?.IpAddress);

        return AuthResult.Succeeded(accessToken, rawRefreshToken, userDto);
    }

    public async Task<AuthResult> RefreshTokenAsync(RefreshRequest request, string? ipAddress, CancellationToken ct = default)
    {
        var validation = await _refreshTokenService.ValidateTokenAsync(request.RefreshToken, ct);

        if (!validation.Success)
        {
            return AuthResult.Failed(validation.Error ?? "Invalid refresh token.");
        }

        var oldToken = validation.TokenEntity!;
        var user = validation.User!;
        var company = validation.Company;
        var role = validation.Role!;

        var (newRawToken, _) = _refreshTokenService.CreateRefreshToken(user.UserId, oldToken.CompanyId, ipAddress);
        await _refreshTokenService.RotateTokenAsync(oldToken, newRawToken, ipAddress, ct);

        var accessToken = _jwtTokenService.GenerateAccessToken(user, company?.CompanyId, company?.CompanyName, role);

        var userDto = new AuthenticatedUserDto(
            user.UserId,
            user.FullName,
            user.Email,
            role,
            company?.CompanyId,
            company?.CompanyName,
            user.MustChangePassword);

        return AuthResult.Succeeded(accessToken, newRawToken, userDto);
    }

    public async Task<bool> LogoutAsync(string rawRefreshToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rawRefreshToken))
        {
            return false;
        }

        var hash = _refreshTokenService.HashToken(rawRefreshToken);
        var token = await _dbContext.RefreshTokens
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(r => r.TokenHash == hash, ct);

        if (token == null || token.IsRevoked)
        {
            return false;
        }

        await _refreshTokenService.RevokeTokenAsync(token, "User logout", ct);
        return true;
    }

    public async Task<AuthResult> ChangePasswordAsync(
        Guid userId,
        Guid? companyId,
        ChangePasswordRequest request,
        ClientInfo client,
        CancellationToken ct = default)
    {
        var user = await _dbContext.Users
            .IgnoreQueryFilters()
            .Include(u => u.CompanyUsers)
                .ThenInclude(cu => cu.Company)
            .FirstOrDefaultAsync(u => u.UserId == userId, ct);

        if (user == null || !user.IsActive)
        {
            return AuthResult.Failed("Your session is no longer valid. Please sign in again.");
        }

        var current = request.CurrentPassword ?? string.Empty;
        var next = request.NewPassword ?? string.Empty;

        if (!_passwordHasher.VerifyPassword(user, user.PasswordHash, current))
        {
            _audit?.Record(SecurityEventType.PasswordChangeFailed, client, user.UserId, user.Email, companyId,
                details: "Current password was wrong");
            await _dbContext.SaveChangesAsync(ct);
            return AuthResult.Failed("Your current password is incorrect.");
        }

        if (string.Equals(current, next, StringComparison.Ordinal))
        {
            return AuthResult.Failed("The new password must be different from your current password.");
        }

        var companyName = companyId.HasValue
            ? user.CompanyUsers.FirstOrDefault(cu => cu.CompanyId == companyId.Value)?.Company?.CompanyName
            : null;
        var policyError = PasswordPolicy.Validate(next,
            new PasswordContext(user.Email, user.FullName, companyName, user.IsPlatformOwner));
        if (policyError != null)
        {
            return AuthResult.Failed(policyError);
        }

        var session = ResolveSession(user, companyId);
        if (session.Error != null)
        {
            return AuthResult.Failed(session.Error);
        }

        user.PasswordHash = _passwordHasher.HashPassword(user, next);
        user.PasswordChangedAt = DateTime.UtcNow;
        user.MustChangePassword = false;
        user.FailedLoginCount = 0;
        user.LockoutEndUtc = null;
        _audit?.Record(SecurityEventType.PasswordChanged, client, user.UserId, user.Email, session.CompanyId);

        // Sign out every other device (new stamp, all refresh tokens revoked, sockets closed) ...
        if (_sessionRevocation != null)
        {
            await _sessionRevocation.RevokeAllSessionsAndSaveAsync(user, "Password changed", ct);
        }
        else
        {
            user.RotateSecurityStamp();
            await _refreshTokenService.RevokeAllUserTokensAsync(user.UserId, "Password changed", ct);
        }

        // ... and keep this device signed in with a fresh session carrying the new stamp.
        var accessToken = _jwtTokenService.GenerateAccessToken(user, session.CompanyId, session.CompanyName, session.Role!);
        var (rawRefreshToken, tokenEntity) = _refreshTokenService.CreateRefreshToken(user.UserId, session.CompanyId, client.IpAddress);
        _dbContext.RefreshTokens.Add(tokenEntity);
        await _dbContext.SaveChangesAsync(ct);

        var userDto = new AuthenticatedUserDto(
            user.UserId, user.FullName, user.Email, session.Role!, session.CompanyId, session.CompanyName, false);
        return AuthResult.Succeeded(accessToken, rawRefreshToken, userDto);
    }

    public async Task<AuthenticatedUserDto?> GetCurrentUserProfileAsync(
        Guid userId,
        Guid? companyId,
        CancellationToken ct = default)
    {
        var user = await _dbContext.Users
            .IgnoreQueryFilters()
            .Include(u => u.CompanyUsers)
                .ThenInclude(cu => cu.Company)
            .FirstOrDefaultAsync(u => u.UserId == userId, ct);

        if (user == null || !user.IsActive)
        {
            return null;
        }

        if (user.IsPlatformOwner && !companyId.HasValue)
        {
            return new AuthenticatedUserDto(
                user.UserId,
                user.FullName,
                user.Email,
                "PlatformOwner",
                null,
                null,
                user.MustChangePassword);
        }

        if (companyId.HasValue)
        {
            var membership = user.CompanyUsers
                .FirstOrDefault(cu => cu.CompanyId == companyId.Value && cu.IsActive);

            if (membership == null || membership.Company == null || membership.Company.Status != CompanyStatus.Active)
            {
                return null;
            }

            var role = membership.Role == CompanyRole.Admin ? "CompanyAdmin" : "Employee";
            return new AuthenticatedUserDto(
                user.UserId,
                user.FullName,
                user.Email,
                role,
                membership.CompanyId,
                membership.Company.CompanyName,
                user.MustChangePassword);
        }

        return null;
    }

    private sealed record SessionTarget(string? Role, Guid? CompanyId, string? CompanyName, string? Error);

    /// <summary>Which role/company a session for this user is issued for (Platform Owner, or an active membership).</summary>
    private static SessionTarget ResolveSession(User user, Guid? requestedCompanyId)
    {
        if (user.IsPlatformOwner)
        {
            return new SessionTarget("PlatformOwner", null, null, null);
        }

        var activeMemberships = user.CompanyUsers
            .Where(cu => cu.IsActive && cu.Company != null && cu.Company.Status == CompanyStatus.Active)
            // Deterministic default: the user's original (earliest joined) company wins.
            .OrderBy(cu => cu.JoinedAt)
            .ToList();

        if (activeMemberships.Count == 0)
        {
            return new SessionTarget(null, null, null, "User has no active company memberships.");
        }

        CompanyUser chosen;
        if (requestedCompanyId.HasValue)
        {
            var match = activeMemberships.FirstOrDefault(cu => cu.CompanyId == requestedCompanyId.Value);
            if (match == null)
            {
                return new SessionTarget(null, null, null, "User is not an active member of the requested company.");
            }
            chosen = match;
        }
        else
        {
            chosen = activeMemberships.First();
        }

        var role = chosen.Role == CompanyRole.Admin ? "CompanyAdmin" : "Employee";
        return new SessionTarget(role, chosen.CompanyId, chosen.Company?.CompanyName ?? string.Empty, null);
    }
}

/// <summary>
/// Per-account sign-in throttling (OWASP/NIST): after <see cref="Threshold"/> consecutive failures the account is paused,
/// starting at <see cref="BaseDuration"/> and doubling per further failure up to <see cref="MaxDuration"/>. Never permanent.
/// Configure with Security:Lockout:Threshold / BaseMinutes / MaxMinutes (Threshold 0 disables it).
/// </summary>
public sealed record LockoutOptions(int Threshold, TimeSpan BaseDuration, TimeSpan MaxDuration)
{
    public static LockoutOptions From(IConfiguration? configuration)
    {
        var threshold = int.TryParse(configuration?["Security:Lockout:Threshold"], out var t) ? t : 5;
        var baseMinutes = double.TryParse(configuration?["Security:Lockout:BaseMinutes"], out var b) ? b : 1;
        var maxMinutes = double.TryParse(configuration?["Security:Lockout:MaxMinutes"], out var m) ? m : 15;
        return new LockoutOptions(threshold, TimeSpan.FromMinutes(baseMinutes), TimeSpan.FromMinutes(maxMinutes));
    }

    /// <summary>How long to pause sign-in after this many consecutive failures, or null for no pause.</summary>
    public TimeSpan? LockoutFor(int consecutiveFailures)
    {
        if (Threshold <= 0 || consecutiveFailures < Threshold)
        {
            return null;
        }

        var exponent = Math.Min(consecutiveFailures - Threshold, 10);
        var minutes = BaseDuration.TotalMinutes * Math.Pow(2, exponent);
        return TimeSpan.FromMinutes(Math.Min(minutes, MaxDuration.TotalMinutes));
    }
}
