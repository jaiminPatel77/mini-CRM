using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Auth.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Common.Security;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

/// <summary>
/// Administrator-initiated password resets. An administrator never chooses or sees a user's real password:
/// the server generates a one-time temporary password, shown once to the administrator, and the user must
/// replace it at the next sign-in. Every reset signs the user out everywhere and is audited.
/// </summary>
public class PasswordResetService : IPasswordResetService
{
    private readonly MiniCrmDbContext _dbContext;
    private readonly ITenantContext _tenantContext;
    private readonly IPasswordHasherService _passwordHasher;
    private readonly ISessionRevocationService _sessionRevocation;
    private readonly SecurityAuditLog _audit;

    public PasswordResetService(
        MiniCrmDbContext dbContext,
        ITenantContext tenantContext,
        IPasswordHasherService passwordHasher,
        ISessionRevocationService sessionRevocation,
        SecurityAuditLog audit)
    {
        _dbContext = dbContext;
        _tenantContext = tenantContext;
        _passwordHasher = passwordHasher;
        _sessionRevocation = sessionRevocation;
        _audit = audit;
    }

    public async Task<PasswordResetResult> ResetCompanyMemberPasswordAsync(
        Guid actorUserId, Guid targetUserId, ClientInfo client, CancellationToken ct = default)
    {
        if (!_tenantContext.HasTenant)
        {
            throw new UnauthorizedAccessException("No active company.");
        }

        var companyId = _tenantContext.CurrentCompanyId!.Value;

        if (actorUserId == targetUserId)
        {
            throw new InvalidOperationException("Use \"Change password\" to change your own password.");
        }

        var target = await LoadUserAsync(targetUserId, ct);
        var membership = target?.CompanyUsers.FirstOrDefault(cu => cu.CompanyId == companyId);
        if (target == null || membership == null)
        {
            throw new KeyNotFoundException("This user is not a member of your company.");
        }

        if (target.IsPlatformOwner)
        {
            throw new UnauthorizedAccessException("The Platform Owner's password cannot be reset by a company administrator.");
        }

        // A person who also belongs to another company shares one password across companies: a single company's
        // admin must not be able to take over their access elsewhere.
        if (target.CompanyUsers.Any(cu => cu.CompanyId != companyId))
        {
            throw new InvalidOperationException(
                "This user also belongs to another company. Ask the Platform Owner to reset their password.");
        }

        var companyName = membership.Company?.CompanyName;
        return await ResetAsync(target, companyName, SecurityEventType.PasswordResetByAdmin, actorUserId, companyId, client, ct);
    }

    public async Task<PasswordResetResult> ResetCompanyAdminPasswordAsync(
        Guid actorUserId, Guid companyId, Guid targetUserId, ClientInfo client, CancellationToken ct = default)
    {
        var target = await LoadUserAsync(targetUserId, ct);
        var membership = target?.CompanyUsers.FirstOrDefault(cu => cu.CompanyId == companyId);
        if (target == null || membership == null || membership.Role != CompanyRole.Admin)
        {
            throw new KeyNotFoundException("This user is not an administrator of the selected company.");
        }

        if (target.IsPlatformOwner || target.UserId == actorUserId)
        {
            throw new InvalidOperationException("Use \"Change password\" to change your own password.");
        }

        var companyName = membership.Company?.CompanyName;
        return await ResetAsync(target, companyName, SecurityEventType.PasswordResetByPlatformOwner, actorUserId, companyId, client, ct);
    }

    public async Task<IReadOnlyList<CompanyAdminDto>> GetCompanyAdminsAsync(Guid companyId, CancellationToken ct = default)
    {
        var companyExists = await _dbContext.Companies.IgnoreQueryFilters().AnyAsync(c => c.CompanyId == companyId, ct);
        if (!companyExists)
        {
            throw new KeyNotFoundException("Company not found.");
        }

        return await _dbContext.CompanyUsers
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Where(cu => cu.CompanyId == companyId && cu.Role == CompanyRole.Admin)
            .OrderBy(cu => cu.JoinedAt)
            .Select(cu => new CompanyAdminDto(
                cu.UserId,
                cu.User!.FullName,
                cu.User!.Email,
                cu.IsActive && cu.User!.IsActive,
                cu.User!.MustChangePassword))
            .ToListAsync(ct);
    }

    public async Task<string> BreakGlassResetPlatformOwnerAsync(string? email, string newPassword, CancellationToken ct = default)
    {
        var owners = await _dbContext.Users
            .IgnoreQueryFilters()
            .Where(u => u.IsPlatformOwner)
            .ToListAsync(ct);

        User? owner;
        if (!string.IsNullOrWhiteSpace(email))
        {
            var normalized = email.Trim().ToLowerInvariant();
            owner = owners.FirstOrDefault(u => u.Email.ToLower() == normalized);
            if (owner == null)
            {
                throw new KeyNotFoundException($"No Platform Owner account with email '{normalized}'.");
            }
        }
        else if (owners.Count == 1)
        {
            owner = owners[0];
        }
        else
        {
            throw new InvalidOperationException(owners.Count == 0
                ? "No Platform Owner account exists."
                : "More than one Platform Owner exists. Pass --email to choose one.");
        }

        var policyError = PasswordPolicy.Validate(newPassword,
            new PasswordContext(owner.Email, owner.FullName, null, IsPlatformOwner: true));
        if (policyError != null)
        {
            throw new InvalidOperationException(policyError);
        }

        owner.PasswordHash = _passwordHasher.HashPassword(owner, newPassword);
        owner.PasswordChangedAt = DateTime.UtcNow;
        owner.MustChangePassword = false;
        owner.FailedLoginCount = 0;
        owner.LockoutEndUtc = null;
        owner.IsActive = true;
        _audit.Record(SecurityEventType.PasswordResetBreakGlass, new ClientInfo("server-console", null),
            owner.UserId, owner.Email, details: "Reset from the server console");

        await _sessionRevocation.RevokeAllSessionsAndSaveAsync(owner, "Platform Owner password reset from server console", ct);
        return owner.Email;
    }

    private Task<User?> LoadUserAsync(Guid userId, CancellationToken ct) =>
        _dbContext.Users
            .IgnoreQueryFilters()
            .Include(u => u.CompanyUsers)
                .ThenInclude(cu => cu.Company)
            .FirstOrDefaultAsync(u => u.UserId == userId, ct);

    private async Task<PasswordResetResult> ResetAsync(
        User target,
        string? companyName,
        SecurityEventType eventType,
        Guid actorUserId,
        Guid companyId,
        ClientInfo client,
        CancellationToken ct)
    {
        var temporaryPassword = TemporaryPasswordGenerator.Generate(
            new PasswordContext(target.Email, target.FullName, companyName));

        target.PasswordHash = _passwordHasher.HashPassword(target, temporaryPassword);
        target.PasswordChangedAt = DateTime.UtcNow;
        target.MustChangePassword = true;
        target.FailedLoginCount = 0;
        target.LockoutEndUtc = null;
        _audit.Record(eventType, client, target.UserId, target.Email, companyId, actorUserId,
            "Temporary password issued; change required at next sign-in");

        await _sessionRevocation.RevokeAllSessionsAndSaveAsync(target, "Password reset by administrator", ct);

        return new PasswordResetResult(target.UserId, target.FullName, target.Email, temporaryPassword);
    }
}
