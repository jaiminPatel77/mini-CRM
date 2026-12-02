using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Companies.Models;

public record CreateCompanyRequest(
    string CompanyName,
    string CompanyCode,
    string AdminFullName,
    string AdminEmail,
    string AdminPassword,
    int? MaxAdmins = 2,
    int? MaxEmployees = 10);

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
    DateTime CreatedAt,
    string? AdminEmail = null);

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

public record CompanyUserLimitsDto(
    Guid CompanyId,
    int? MaxAdmins,
    int? MaxEmployees,
    int ActiveAdmins,
    int ActiveEmployees);

public record UpdateCompanyUserLimitsRequest(
    int? MaxAdmins,
    int? MaxEmployees);

public record CompanyCapacityDto(
    int ActiveAdmins,
    int? MaxAdmins,
    int ActiveEmployees,
    int? MaxEmployees,
    bool CanAddAdmin,
    bool CanAddEmployee);


