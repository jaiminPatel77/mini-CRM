using MiniCRM.Application.Companies.Models;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Common.Interfaces;

public interface ICompanyService
{
    Task<CompanyDto> ProvisionCompanyAsync(CreateCompanyRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<CompanySummaryDto>> GetAllCompaniesAsync(CancellationToken ct = default);
    Task<bool> SetCompanyStatusAsync(Guid companyId, CompanyStatus status, CancellationToken ct = default);
    Task<CompanyProfileDto?> GetCompanyProfileAsync(Guid companyId, CancellationToken ct = default);
    Task<CompanyProfileDto?> UpdateCompanyProfileAsync(Guid companyId, UpdateCompanyProfileRequest request, CancellationToken ct = default);
    Task<PlatformDashboardSummaryDto> GetPlatformSummaryAsync(CancellationToken ct = default);
    Task<CompanyUserLimitsDto?> GetCompanyUserLimitsAsync(Guid companyId, CancellationToken ct = default);
    Task<CompanyUserLimitsDto?> UpdateCompanyUserLimitsAsync(Guid companyId, UpdateCompanyUserLimitsRequest request, CancellationToken ct = default);
    Task<CompanyCapacityDto> GetCompanyCapacityAsync(Guid companyId, CancellationToken ct = default);
}

