using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Companies.Models;

public record CreateCompanyRequest(
    string CompanyName,
    string CompanyCode,
    string AdminFullName,
    string AdminEmail,
    string AdminPassword);

public record CompanyDto(
    Guid CompanyId,
    string CompanyName,
    string CompanyCode,
    CompanyStatus Status,
    DateTime CreatedAt);

public record CompanySummaryDto(
    Guid CompanyId,
    string CompanyName,
    string CompanyCode,
    CompanyStatus Status,
    int EmployeeCount,
    DateTime CreatedAt);

public record UpdateCompanyStatusRequest(CompanyStatus Status);

public record CompanyProfileDto(
    Guid CompanyId,
    string CompanyName,
    string CompanyCode,
    CompanyStatus Status,
    DateTime CreatedAt,
    int EmployeeCount,
    int WhatsAppAccountCount);

public record UpdateCompanyProfileRequest(string CompanyName);

public record PlatformDashboardSummaryDto(
    int TotalCompanies,
    int ActiveCompanies,
    int TotalUsers,
    int TotalLeadsAcrossPlatform,
    int ActiveWhatsAppAccounts,
    double SyncHealthPercentage,
    int RecentProvisioningCount,
    int SystemAlertsCount);


