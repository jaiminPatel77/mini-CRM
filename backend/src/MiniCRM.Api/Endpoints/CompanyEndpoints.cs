using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Employees.Models;

namespace MiniCRM.Api.Endpoints;

public static class CompanyEndpoints
{
    public static IEndpointRouteBuilder MapCompanyEndpoints(this IEndpointRouteBuilder endpoints)
    {
        // 1. Company Profile & Settings
        var profileGroup = endpoints.MapGroup("/api/v1/company/profile")
            .WithTags("Company Profile");

        profileGroup.MapGet("/", async (
            ITenantContext tenantContext,
            ICompanyService companyService,
            CancellationToken ct) =>
        {
            if (!tenantContext.HasTenant || !tenantContext.CurrentCompanyId.HasValue)
            {
                return Results.BadRequest(new { message = "Company context is missing." });
            }

            var profile = await companyService.GetCompanyProfileAsync(tenantContext.CurrentCompanyId.Value, ct);
            if (profile == null)
            {
                return Results.NotFound(new { message = "Company profile not found." });
            }

            return Results.Ok(profile);
        })
        .WithName("GetCompanyProfile")
        .RequireAuthorization("RequireCompanyMember")
        .Produces<CompanyProfileDto>(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status404NotFound);

        profileGroup.MapPut("/", async (
            UpdateCompanyProfileRequest request,
            ITenantContext tenantContext,
            ICompanyService companyService,
            CancellationToken ct) =>
        {
            if (!tenantContext.HasTenant || !tenantContext.CurrentCompanyId.HasValue)
            {
                return Results.BadRequest(new { message = "Company context is missing." });
            }

            try
            {
                var updated = await companyService.UpdateCompanyProfileAsync(tenantContext.CurrentCompanyId.Value, request, ct);
                if (updated == null)
                {
                    return Results.NotFound(new { message = "Company not found." });
                }
                return Results.Ok(updated);
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        })
        .WithName("UpdateCompanyProfile")
        .RequireAuthorization("RequireCompanyAdmin")
        .Produces<CompanyProfileDto>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status400BadRequest);

        // 2. Company Employees
        var group = endpoints.MapGroup("/api/v1/company/employees")
            .WithTags("Company Employees");

        group.MapGet("/", async (IEmployeeService employeeService, CancellationToken ct) =>
        {
            var employees = await employeeService.GetEmployeesAsync(ct);
            return Results.Ok(employees);
        })
        .WithName("GetCompanyEmployees")
        .RequireAuthorization("RequireCompanyMember")
        .Produces<IReadOnlyList<EmployeeDto>>(StatusCodes.Status200OK);

        group.MapPost("/", async (
            CreateEmployeeRequest request,
            IEmployeeService employeeService,
            CancellationToken ct) =>
        {
            try
            {
                var employee = await employeeService.CreateEmployeeAsync(request, ct);
                return Results.Created($"/api/v1/company/employees/{employee.UserId}", employee);
            }
            catch (InvalidOperationException ex)
            {
                return Results.Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "Employee Creation Failed");
            }
        })
        .WithName("CreateCompanyEmployee")
        .RequireAuthorization("RequireCompanyAdmin")
        .Produces<EmployeeDto>(StatusCodes.Status201Created)
        .ProducesProblem(StatusCodes.Status400BadRequest);

        group.MapPatch("/{id:guid}/status", async (
            Guid id,
            UpdateEmployeeStatusRequest request,
            IEmployeeService employeeService,
            CancellationToken ct) =>
        {
            try
            {
                var updated = await employeeService.SetEmployeeStatusAsync(id, request.IsActive, ct);
                if (!updated)
                {
                    return Results.NotFound(new { message = $"Employee '{id}' not found in active company." });
                }

                return Results.Ok(new { message = $"Employee active status updated to {request.IsActive}" });
            }
            catch (InvalidOperationException ex)
            {
                return Results.Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "Status Update Failed");
            }
        })
        .WithName("UpdateEmployeeStatus")
        .RequireAuthorization("RequireCompanyAdmin")
        .Produces(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status404NotFound)
        .ProducesProblem(StatusCodes.Status400BadRequest);

        // 3. Company Capacity
        var capacityGroup = endpoints.MapGroup("/api/v1/company/capacity")
            .WithTags("Company Capacity");

        capacityGroup.MapGet("/", async (
            ITenantContext tenantContext,
            ICompanyService companyService,
            CancellationToken ct) =>
        {
            if (!tenantContext.HasTenant || !tenantContext.CurrentCompanyId.HasValue)
            {
                return Results.BadRequest(new { message = "Company context is missing." });
            }

            var capacity = await companyService.GetCompanyCapacityAsync(tenantContext.CurrentCompanyId.Value, ct);
            if (capacity == null)
            {
                return Results.NotFound(new { message = "Company capacity not found." });
            }

            return Results.Ok(capacity);
        })
        .WithName("GetCompanyCapacity")
        .RequireAuthorization("RequireCompanyMember")
        .Produces<CompanyCapacityDto>(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status404NotFound);

        return endpoints;
    }
}

