using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Common.Security;
using MiniCRM.Application.Employees.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class EmployeeService : IEmployeeService
{
    private readonly MiniCrmDbContext _dbContext;
    private readonly ITenantContext _tenantContext;
    private readonly IPasswordHasherService _passwordHasher;
    private readonly IUserSessionValidator? _sessionValidator;
    private readonly IRealtimeConnectionTerminator? _realtime;

    public EmployeeService(
        MiniCrmDbContext dbContext,
        ITenantContext tenantContext,
        IPasswordHasherService passwordHasher,
        IUserSessionValidator? sessionValidator = null,
        IRealtimeConnectionTerminator? realtime = null)
    {
        _dbContext = dbContext;
        _tenantContext = tenantContext;
        _passwordHasher = passwordHasher;
        _sessionValidator = sessionValidator;
        _realtime = realtime;
    }

    public async Task<IReadOnlyList<EmployeeDto>> GetEmployeesAsync(CancellationToken ct = default)
    {
        var activeCompanyId = EnsureActiveTenant();

        var employees = await _dbContext.CompanyUsers
            .Where(cu => cu.CompanyId == activeCompanyId)
            .Include(cu => cu.User)
            .OrderBy(cu => cu.JoinedAt)
            .Select(cu => new EmployeeDto(
                cu.User!.UserId,
                cu.User.FullName,
                cu.User.Email,
                cu.Role,
                cu.IsActive,
                cu.JoinedAt))
            .ToListAsync(ct);

        return employees;
    }

    public async Task<EmployeeDto> CreateEmployeeAsync(CreateEmployeeRequest request, CancellationToken ct = default)
    {
        var activeCompanyId = EnsureActiveTenant();
        await using var seatLock = await BeginSeatLockAsync(activeCompanyId, ct);
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var existingUser = await _dbContext.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct);

        User user;
        if (existingUser != null)
        {
            if (existingUser.IsPlatformOwner)
            {
                throw new InvalidOperationException("This email address cannot be added to a company.");
            }

            var alreadyMember = await _dbContext.CompanyUsers
                .AnyAsync(cu => cu.CompanyId == activeCompanyId && cu.UserId == existingUser.UserId, ct);

            if (alreadyMember)
            {
                throw new InvalidOperationException($"User with email '{request.Email}' is already registered in this company.");
            }

            user = existingUser;
        }
        else
        {
            var companyName = await _dbContext.Companies
                .IgnoreQueryFilters()
                .Where(c => c.CompanyId == activeCompanyId)
                .Select(c => c.CompanyName)
                .FirstOrDefaultAsync(ct);
            var passwordError = PasswordPolicy.Validate(request.Password,
                new PasswordContext(normalizedEmail, request.FullName, companyName));
            if (passwordError != null)
            {
                throw new InvalidOperationException(passwordError);
            }

            user = new User
            {
                UserId = Guid.NewGuid(),
                FullName = request.FullName.Trim(),
                Email = normalizedEmail,
                IsActive = true,
                IsPlatformOwner = false,
                CreatedAt = DateTime.UtcNow
            };
            user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);
            _dbContext.Users.Add(user);
        }

        // Enforce per-company user limits
        var limits = await _dbContext.CompanyUserLimits
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(l => l.CompanyId == activeCompanyId, ct);

        if (limits != null)
        {
            var maxAllowed = request.Role == CompanyRole.Admin ? limits.MaxAdmins : limits.MaxEmployees;
            if (maxAllowed.HasValue)
            {
                var activeCount = await _dbContext.CompanyUsers
                    .CountAsync(cu => cu.CompanyId == activeCompanyId && cu.Role == request.Role && cu.IsActive, ct);

                if (activeCount >= maxAllowed.Value)
                {
                    throw new InvalidOperationException($"Company has reached its seat limit of {maxAllowed.Value} active {request.Role}s.");
                }
            }
        }

        var companyUser = new CompanyUser
        {
            CompanyUserId = Guid.NewGuid(),
            CompanyId = activeCompanyId,
            UserId = user.UserId,
            Role = request.Role,
            IsActive = true,
            JoinedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.CompanyUsers.Add(companyUser);

        // Materialize active unexpired announcements for the new member
        var now = DateTime.UtcNow;
        var activeAnnouncements = await _dbContext.Announcements
            .IgnoreQueryFilters()
            .Include(a => a.CompanyTargets)
            .Where(a => a.Status == AnnouncementStatus.Published &&
                        (!a.ExpiresAt.HasValue || a.ExpiresAt.Value > now) &&
                        (a.Audience == AnnouncementAudience.Both ||
                         (request.Role == CompanyRole.Admin && a.Audience == AnnouncementAudience.AdminOnly) ||
                         (request.Role == CompanyRole.Employee && a.Audience == AnnouncementAudience.EmployeeOnly)) &&
                        (a.TargetScope == AnnouncementTargetScope.AllCompanies ||
                         a.CompanyTargets.Any(t => t.CompanyId == activeCompanyId)))
            .ToListAsync(ct);

        foreach (var ann in activeAnnouncements)
        {
            _dbContext.UserNotifications.Add(new UserNotification
            {
                NotificationId = Guid.NewGuid(),
                AnnouncementId = ann.AnnouncementId,
                UserId = user.UserId,
                CompanyId = activeCompanyId,
                IsRead = false,
                CreatedAt = now
            });
        }

        try
        {
            await _dbContext.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Unique (CompanyId, UserId) / Email index lost a race with a concurrent request for the same person.
            throw new InvalidOperationException($"User with email '{request.Email}' is already registered in this company.");
        }

        if (seatLock != null)
        {
            await seatLock.CommitAsync(ct);
        }

        return new EmployeeDto(
            user.UserId,
            user.FullName,
            user.Email,
            companyUser.Role,
            companyUser.IsActive,
            companyUser.JoinedAt);
    }

    public async Task<bool> SetEmployeeStatusAsync(Guid employeeUserId, bool isActive, CancellationToken ct = default)
    {
        var activeCompanyId = EnsureActiveTenant();
        await using var seatLock = await BeginSeatLockAsync(activeCompanyId, ct);

        var companyUser = await _dbContext.CompanyUsers
            .FirstOrDefaultAsync(cu => cu.CompanyId == activeCompanyId && cu.UserId == employeeUserId, ct);

        if (companyUser == null)
        {
            return false;
        }

        if (!isActive && companyUser.Role == CompanyRole.Admin)
        {
            var activeAdminCount = await _dbContext.CompanyUsers
                .CountAsync(cu => cu.CompanyId == activeCompanyId && cu.Role == CompanyRole.Admin && cu.IsActive && cu.UserId != employeeUserId, ct);

            if (activeAdminCount == 0)
            {
                throw new InvalidOperationException("Cannot deactivate the company's only remaining active administrator.");
            }
        }

        if (isActive && !companyUser.IsActive)
        {
            var limits = await _dbContext.CompanyUserLimits
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(l => l.CompanyId == activeCompanyId, ct);

            if (limits != null)
            {
                var maxAllowed = companyUser.Role == CompanyRole.Admin ? limits.MaxAdmins : limits.MaxEmployees;
                if (maxAllowed.HasValue)
                {
                    var activeCount = await _dbContext.CompanyUsers
                        .CountAsync(cu => cu.CompanyId == activeCompanyId && cu.Role == companyUser.Role && cu.IsActive, ct);

                    if (activeCount >= maxAllowed.Value)
                    {
                        throw new InvalidOperationException($"Cannot reactivate {companyUser.Role}. Company seat limit of {maxAllowed.Value} active {companyUser.Role}s has been reached.");
                    }
                }
            }
        }

        companyUser.IsActive = isActive;

        if (!isActive)
        {
            // Immediate revocation of all active sessions for this user in this company
            var activeTokens = await _dbContext.RefreshTokens
                .IgnoreQueryFilters()
                .Where(r => r.UserId == employeeUserId && r.CompanyId == activeCompanyId && r.RevokedAt == null)
                .ToListAsync(ct);

            var now = DateTime.UtcNow;
            foreach (var token in activeTokens)
            {
                token.RevokedAt = now;
                token.RevokedReason = "Employee membership deactivated";
            }

            // New security stamp: the deactivated member's current access tokens stop working on the next request
            // (sessions in other companies simply refresh and continue).
            var user = await _dbContext.Users
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(u => u.UserId == employeeUserId, ct);
            user?.RotateSecurityStamp();
        }

        await _dbContext.SaveChangesAsync(ct);

        if (!isActive)
        {
            _sessionValidator?.Invalidate(employeeUserId);
            _realtime?.DisconnectUser(employeeUserId);
        }

        if (seatLock != null)
        {
            await seatLock.CommitAsync(ct);
        }
        return true;
    }

    /// <summary>
    /// Serializes seat-consuming changes (create / reactivate) per company so two concurrent requests cannot
    /// both pass the MaxAdmins / MaxEmployees check. PostgreSQL: transaction-scoped advisory lock keyed on the
    /// company id (released automatically on commit/rollback). Other providers (SQLite tests) are single-writer.
    /// </summary>
    private async Task<IDbContextTransaction?> BeginSeatLockAsync(Guid companyId, CancellationToken ct)
    {
        if (!_dbContext.Database.IsNpgsql() || _dbContext.Database.CurrentTransaction != null)
        {
            return null;
        }

        var transaction = await _dbContext.Database.BeginTransactionAsync(ct);
        var lockKey = $"company-seats:{companyId:N}";
        await _dbContext.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtext({lockKey}))", ct);
        return transaction;
    }

    private Guid EnsureActiveTenant()
    {
        if (!_tenantContext.HasTenant || !_tenantContext.CurrentCompanyId.HasValue)
        {
            throw new InvalidOperationException("An active company tenant context is required for employee operations.");
        }

        return _tenantContext.CurrentCompanyId.Value;
    }
}
