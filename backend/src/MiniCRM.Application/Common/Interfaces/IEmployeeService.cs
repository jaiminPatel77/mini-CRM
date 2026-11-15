using MiniCRM.Application.Employees.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface IEmployeeService
{
    Task<IReadOnlyList<EmployeeDto>> GetEmployeesAsync(CancellationToken ct = default);
    Task<EmployeeDto> CreateEmployeeAsync(CreateEmployeeRequest request, CancellationToken ct = default);
    Task<bool> SetEmployeeStatusAsync(Guid employeeUserId, bool isActive, CancellationToken ct = default);
}

