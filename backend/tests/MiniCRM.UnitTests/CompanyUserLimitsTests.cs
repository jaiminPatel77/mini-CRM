using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Employees.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;
using Xunit;

namespace MiniCRM.UnitTests;

public class CompanyUserLimitsTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly TenantContext _tenantContext;
    private readonly DbContextOptions<MiniCrmDbContext> _options;

    private readonly Guid _companyId = Guid.NewGuid();
    private readonly Guid _adminId = Guid.NewGuid();

    public CompanyUserLimitsTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        _options = new DbContextOptionsBuilder<MiniCrmDbContext>()
            .UseSqlite(_connection)
            .Options;

        _tenantContext = new TenantContext();

        using var seedContext = new MiniCrmDbContext(_options, _tenantContext);
        seedContext.Database.EnsureCreated();

        var company = new Company
        {
            CompanyId = _companyId,
            CompanyName = "Test Corp",
            CompanyCode = "TEST",
            Status = CompanyStatus.Active
        };
        seedContext.Companies.Add(company);

        var adminUser = new User
        {
            UserId = _adminId,
            Email = "admin@test.com",
            PasswordHash = "hash",
            FullName = "Admin Test",
            IsActive = true
        };
        seedContext.Users.Add(adminUser);

        seedContext.CompanyUsers.Add(new CompanyUser
        {
            CompanyId = _companyId,
            UserId = _adminId,
            Role = CompanyRole.Admin,
            IsActive = true
        });

        // Set limits: MaxAdmins = 1, MaxEmployees = 2
        seedContext.CompanyUserLimits.Add(new CompanyUserLimits
        {
            CompanyId = _companyId,
            MaxAdmins = 1,
            MaxEmployees = 2
        });

        seedContext.SaveChanges();
    }

    [Fact]
    public async Task GetCompanyCapacityAsync_ReturnsCurrentCountsAndRemainingStatus()
    {
        using var context = new MiniCrmDbContext(_options, _tenantContext);
        var passwordHasher = new PasswordHasherService();
        var companyService = new CompanyService(context, passwordHasher);

        var capacity = await companyService.GetCompanyCapacityAsync(_companyId);

        Assert.NotNull(capacity);
        Assert.Equal(1, capacity.ActiveAdmins);
        Assert.Equal(1, capacity.MaxAdmins);
        Assert.False(capacity.CanAddAdmin); // Already at 1 of 1

        Assert.Equal(0, capacity.ActiveEmployees);
        Assert.Equal(2, capacity.MaxEmployees);
        Assert.True(capacity.CanAddEmployee); // 0 of 2
    }

    [Fact]
    public async Task UpdateCompanyUserLimitsAsync_LoweringBelowActiveCount_ThrowsInvalidOperationException()
    {
        using var context = new MiniCrmDbContext(_options, _tenantContext);
        var passwordHasher = new PasswordHasherService();
        var companyService = new CompanyService(context, passwordHasher);

        // Active admins = 1, trying to set MaxAdmins = 0
        var request = new UpdateCompanyUserLimitsRequest(MaxAdmins: 0, MaxEmployees: 5);

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            companyService.UpdateCompanyUserLimitsAsync(_companyId, request));

        Assert.Contains("MaxAdmins must be at least 1", ex.Message);
    }

    [Fact]
    public async Task CreateEmployeeAsync_ExceedingLimit_ThrowsInvalidOperationException()
    {
        using var context = new MiniCrmDbContext(_options, _tenantContext);
        _tenantContext.SetTenant(_companyId);
        var passwordHasher = new PasswordHasherService();
        var employeeService = new EmployeeService(context, _tenantContext, passwordHasher);

        // Create 2 employees (reaches limit)
        await employeeService.CreateEmployeeAsync(new CreateEmployeeRequest("Emp 1", "emp1@test.com", "Lumen-Garnet-Pylon-42", CompanyRole.Employee));
        await employeeService.CreateEmployeeAsync(new CreateEmployeeRequest("Emp 2", "emp2@test.com", "Lumen-Garnet-Pylon-42", CompanyRole.Employee));

        // 3rd employee should fail
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            employeeService.CreateEmployeeAsync(new CreateEmployeeRequest("Emp 3", "emp3@test.com", "Lumen-Garnet-Pylon-42", CompanyRole.Employee)));

        Assert.Contains("seat limit of 2", ex.Message);
    }

    [Fact]
    public async Task SetEmployeeStatusAsync_LastAdmin_ThrowsInvalidOperationException()
    {
        using var context = new MiniCrmDbContext(_options, _tenantContext);
        _tenantContext.SetTenant(_companyId);
        var passwordHasher = new PasswordHasherService();
        var employeeService = new EmployeeService(context, _tenantContext, passwordHasher);

        // Deactivating the sole admin must fail
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            employeeService.SetEmployeeStatusAsync(_adminId, false));

        Assert.Contains("only remaining active administrator", ex.Message);
    }

    public void Dispose()
    {
        _connection.Dispose();
    }
}
