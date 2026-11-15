using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Employees.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class EmployeeService : IEmployeeService
{
    private readonly MiniCrmDbContext _dbContext;
    private readonly ITenantContext _tenantContext;
    private readonly IPasswordHasherService _passwordHasher;

    public EmployeeService(
        MiniCrmDbContext dbContext,
        ITenantContext tenantContext,
        IPasswordHasherService passwordHasher)
    {
        _dbContext = dbContext;
        _tenantContext = tenantContext;
        _passwordHasher = passwordHasher;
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
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var existingUser = await _dbContext.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct);

        User user;
        if (existingUser != null)
        {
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
        await _dbContext.SaveChangesAsync(ct);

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

        var companyUser = await _dbContext.CompanyUsers
            .FirstOrDefaultAsync(cu => cu.CompanyId == activeCompanyId && cu.UserId == employeeUserId, ct);

        if (companyUser == null)
        {
            return false;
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
        }

        await _dbContext.SaveChangesAsync(ct);
        return true;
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
