using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Employees.Models;

public record CreateEmployeeRequest(
    string FullName,
    string Email,
    string Password,
    CompanyRole Role);

public record EmployeeDto(
    Guid UserId,
    string FullName,
    string Email,
    CompanyRole Role,
    bool IsActive,
    DateTime JoinedAt);

public record UpdateEmployeeStatusRequest(bool IsActive);

