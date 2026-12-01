using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Auth.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class AuthService : IAuthService
{
    private readonly MiniCrmDbContext _dbContext;
    private readonly IPasswordHasherService _passwordHasher;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly IRefreshTokenService _refreshTokenService;

    public AuthService(
        MiniCrmDbContext dbContext,
        IPasswordHasherService passwordHasher,
        IJwtTokenService jwtTokenService,
        IRefreshTokenService refreshTokenService)
    {
        _dbContext = dbContext;
        _passwordHasher = passwordHasher;
        _jwtTokenService = jwtTokenService;
        _refreshTokenService = refreshTokenService;
    }

    public async Task<AuthResult> LoginAsync(LoginRequest request, string? ipAddress, CancellationToken ct = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var user = await _dbContext.Users
            .IgnoreQueryFilters()
            .Include(u => u.CompanyUsers)
                .ThenInclude(cu => cu.Company)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct);

        if (user == null || !_passwordHasher.VerifyPassword(user, user.PasswordHash, request.Password))
        {
            return AuthResult.Failed("Invalid email or password.");
        }

        if (!user.IsActive)
        {
            return AuthResult.Failed("User account is deactivated. Contact your administrator.");
        }

        string role;
        Guid? companyId = null;
        string? companyName = null;

        if (user.IsPlatformOwner)
        {
            role = "PlatformOwner";
        }
        else
        {
            var activeMemberships = user.CompanyUsers
                .Where(cu => cu.IsActive && cu.Company != null && cu.Company.Status == CompanyStatus.Active)
                // Deterministic default: the user's original (earliest joined) company wins.
                .OrderBy(cu => cu.JoinedAt)
                .ToList();

            if (activeMemberships.Count == 0)
            {
                return AuthResult.Failed("User has no active company memberships.");
            }

            CompanyUser chosenMembership;
            if (request.CompanyId.HasValue)
            {
                var match = activeMemberships.FirstOrDefault(cu => cu.CompanyId == request.CompanyId.Value);
                if (match == null)
                {
                    return AuthResult.Failed("User is not an active member of the requested company.");
                }
                chosenMembership = match;
            }
            else
            {
                chosenMembership = activeMemberships.First();
            }

            role = chosenMembership.Role == CompanyRole.Admin ? "CompanyAdmin" : "Employee";
            companyId = chosenMembership.CompanyId;
            companyName = chosenMembership.Company?.CompanyName ?? string.Empty;
        }

        var accessToken = _jwtTokenService.GenerateAccessToken(user, companyId, companyName, role);
        var (rawRefreshToken, tokenEntity) = _refreshTokenService.CreateRefreshToken(user.UserId, companyId, ipAddress);

        _dbContext.RefreshTokens.Add(tokenEntity);
        await _dbContext.SaveChangesAsync(ct);

        var userDto = new AuthenticatedUserDto(
            user.UserId,
            user.FullName,
            user.Email,
            role,
            companyId,
            companyName);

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
            company?.CompanyName);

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
                null);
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
                membership.Company.CompanyName);
        }

        return null;
    }
}
