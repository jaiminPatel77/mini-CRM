using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class CompanyService : ICompanyService
{
    private readonly MiniCrmDbContext _dbContext;
    private readonly IPasswordHasherService _passwordHasher;

    public CompanyService(MiniCrmDbContext dbContext, IPasswordHasherService passwordHasher)
    {
        _dbContext = dbContext;
        _passwordHasher = passwordHasher;
    }

    public async Task<CompanyDto> ProvisionCompanyAsync(CreateCompanyRequest request, CancellationToken ct = default)
    {
        var normalizedCode = request.CompanyCode.Trim().ToUpperInvariant();
        var codeExists = await _dbContext.Companies
            .IgnoreQueryFilters()
            .AnyAsync(c => c.CompanyCode.ToUpper() == normalizedCode, ct);

        if (codeExists)
        {
            throw new InvalidOperationException($"Company code '{request.CompanyCode}' is already registered.");
        }

        var company = new Company
        {
            CompanyId = Guid.NewGuid(),
            CompanyName = request.CompanyName.Trim(),
            CompanyCode = normalizedCode,
            Status = CompanyStatus.Active,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Companies.Add(company);

        var normalizedEmail = request.AdminEmail.Trim().ToLowerInvariant();
        var adminUser = await _dbContext.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct);

        if (adminUser == null)
        {
            adminUser = new User
            {
                UserId = Guid.NewGuid(),
                FullName = request.AdminFullName.Trim(),
                Email = normalizedEmail,
                IsActive = true,
                IsPlatformOwner = false,
                CreatedAt = DateTime.UtcNow
            };
            adminUser.PasswordHash = _passwordHasher.HashPassword(adminUser, request.AdminPassword);
            _dbContext.Users.Add(adminUser);
        }
        else
        {
            adminUser.FullName = request.AdminFullName.Trim();
            adminUser.IsActive = true;
            adminUser.PasswordHash = _passwordHasher.HashPassword(adminUser, request.AdminPassword);
        }

        var companyUser = new CompanyUser
        {
            CompanyUserId = Guid.NewGuid(),
            CompanyId = company.CompanyId,
            UserId = adminUser.UserId,
            Role = CompanyRole.Admin,
            IsActive = true,
            JoinedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.CompanyUsers.Add(companyUser);
        await _dbContext.SaveChangesAsync(ct);

        return new CompanyDto(
            company.CompanyId,
            company.CompanyName,
            company.CompanyCode,
            company.Status,
            company.CreatedAt);
    }

    public async Task<IReadOnlyList<CompanySummaryDto>> GetAllCompaniesAsync(CancellationToken ct = default)
    {
        var companies = await _dbContext.Companies
            .IgnoreQueryFilters()
            .Include(c => c.CompanyUsers)
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new CompanySummaryDto(
                c.CompanyId,
                c.CompanyName,
                c.CompanyCode,
                c.Status,
                c.CompanyUsers.Count(cu => cu.IsActive),
                c.CreatedAt))
            .ToListAsync(ct);

        return companies;
    }

    public async Task<bool> SetCompanyStatusAsync(Guid companyId, CompanyStatus status, CancellationToken ct = default)
    {
        var company = await _dbContext.Companies
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(c => c.CompanyId == companyId, ct);

        if (company == null)
        {
            return false;
        }

        company.Status = status;

        if (status != CompanyStatus.Active)
        {
            // Revoke all active refresh tokens for this company
            var activeTokens = await _dbContext.RefreshTokens
                .IgnoreQueryFilters()
                .Where(r => r.CompanyId == companyId && r.RevokedAt == null)
                .ToListAsync(ct);

            var now = DateTime.UtcNow;
            foreach (var token in activeTokens)
            {
                token.RevokedAt = now;
                token.RevokedReason = $"Company status set to {status}";
            }
        }

        await _dbContext.SaveChangesAsync(ct);
        return true;
    }

    public async Task<CompanyProfileDto?> GetCompanyProfileAsync(Guid companyId, CancellationToken ct = default)
    {
        var company = await _dbContext.Companies
            .IgnoreQueryFilters()
            .Include(c => c.CompanyUsers)
            .Include(c => c.WhatsAppAccounts)
            .FirstOrDefaultAsync(c => c.CompanyId == companyId, ct);

        if (company == null)
        {
            return null;
        }

        return new CompanyProfileDto(
            company.CompanyId,
            company.CompanyName,
            company.CompanyCode,
            company.Status,
            company.CreatedAt,
            company.CompanyUsers.Count(u => u.IsActive),
            company.WhatsAppAccounts.Count(w => w.Status == WhatsAppAccountStatus.Active));
    }

    public async Task<CompanyProfileDto?> UpdateCompanyProfileAsync(Guid companyId, UpdateCompanyProfileRequest request, CancellationToken ct = default)
    {
        var company = await _dbContext.Companies
            .IgnoreQueryFilters()
            .Include(c => c.CompanyUsers)
            .Include(c => c.WhatsAppAccounts)
            .FirstOrDefaultAsync(c => c.CompanyId == companyId, ct);

        if (company == null)
        {
            return null;
        }

        if (string.IsNullOrWhiteSpace(request.CompanyName))
        {
            throw new InvalidOperationException("Company name cannot be empty.");
        }

        company.CompanyName = request.CompanyName.Trim();
        company.UpdatedAt = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync(ct);

        return new CompanyProfileDto(
            company.CompanyId,
            company.CompanyName,
            company.CompanyCode,
            company.Status,
            company.CreatedAt,
            company.CompanyUsers.Count(u => u.IsActive),
            company.WhatsAppAccounts.Count(w => w.Status == WhatsAppAccountStatus.Active));
    }

    public async Task<PlatformDashboardSummaryDto> GetPlatformSummaryAsync(CancellationToken ct = default)
    {
        var totalCompanies = await _dbContext.Companies.IgnoreQueryFilters().CountAsync(ct);
        var activeCompanies = await _dbContext.Companies.IgnoreQueryFilters().CountAsync(c => c.Status == CompanyStatus.Active, ct);
        var totalUsers = await _dbContext.Users.IgnoreQueryFilters().CountAsync(u => u.IsActive, ct);
        var totalLeads = await _dbContext.Leads.IgnoreQueryFilters().CountAsync(ct);
        var activeWhatsAppAccounts = await _dbContext.WhatsAppAccounts.IgnoreQueryFilters().CountAsync(w => w.Status == WhatsAppAccountStatus.Active, ct);

        var sevenDaysAgo = DateTime.UtcNow.AddDays(-7);
        var recentProvisioning = await _dbContext.Companies.IgnoreQueryFilters().CountAsync(c => c.CreatedAt >= sevenDaysAgo, ct);

        return new PlatformDashboardSummaryDto(
            totalCompanies,
            activeCompanies,
            totalUsers,
            totalLeads,
            activeWhatsAppAccounts,
            99.8,
            recentProvisioning,
            0);
    }
}

