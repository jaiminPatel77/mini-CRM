using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Companies.Models;

namespace MiniCRM.Api.Endpoints;

public static class PlatformEndpoints
{
    public static IEndpointRouteBuilder MapPlatformEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/platform/companies")
            .WithTags("Platform Companies")
            .RequireAuthorization("RequirePlatformOwner");

        group.MapGet("/", async (ICompanyService companyService, CancellationToken ct) =>
        {
            var companies = await companyService.GetAllCompaniesAsync(ct);
            return Results.Ok(companies);
        })
        .WithName("GetPlatformCompanies")
        .Produces<IReadOnlyList<CompanySummaryDto>>(StatusCodes.Status200OK);

        group.MapPost("/", async (
            CreateCompanyRequest request,
            ICompanyService companyService,
            CancellationToken ct) =>
        {
            try
            {
                var company = await companyService.ProvisionCompanyAsync(request, ct);
                return Results.Created($"/api/v1/platform/companies/{company.CompanyId}", company);
            }
            catch (InvalidOperationException ex)
            {
                return Results.Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "Provisioning Failed");
            }
        })
        .WithName("ProvisionCompany")
        .Produces<CompanyDto>(StatusCodes.Status201Created)
        .ProducesProblem(StatusCodes.Status400BadRequest);

        group.MapPatch("/{id:guid}/status", async (
            Guid id,
            UpdateCompanyStatusRequest request,
            ICompanyService companyService,
            CancellationToken ct) =>
        {
            var updated = await companyService.SetCompanyStatusAsync(id, request.Status, ct);
            if (!updated)
            {
                return Results.NotFound(new { message = $"Company '{id}' not found." });
            }

            return Results.Ok(new { message = $"Company status updated to {request.Status}" });
        })
        .WithName("UpdateCompanyStatus")
        .Produces(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status404NotFound);

        group.MapGet("/{id:guid}/user-limits", async (
            Guid id,
            ICompanyService companyService,
            CancellationToken ct) =>
        {
            var limits = await companyService.GetCompanyUserLimitsAsync(id, ct);
            if (limits == null)
            {
                return Results.NotFound(new { message = $"Company limits for '{id}' not found." });
            }

            return Results.Ok(limits);
        })
        .WithName("GetCompanyUserLimits")
        .Produces<CompanyUserLimitsDto>(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status404NotFound);

        group.MapPut("/{id:guid}/user-limits", async (
            Guid id,
            UpdateCompanyUserLimitsRequest request,
            ICompanyService companyService,
            CancellationToken ct) =>
        {
            try
            {
                var updated = await companyService.UpdateCompanyUserLimitsAsync(id, request, ct);
                return Results.Ok(updated);
            }
            catch (InvalidOperationException ex)
            {
                return Results.Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "User Limits Update Failed");
            }
        })
        .WithName("UpdateCompanyUserLimits")
        .Produces<CompanyUserLimitsDto>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status400BadRequest);

        var dashboardGroup = endpoints.MapGroup("/api/v1/platform/dashboard")
            .WithTags("Platform Dashboard")
            .RequireAuthorization("RequirePlatformOwner");

        dashboardGroup.MapGet("/summary", async (ICompanyService companyService, CancellationToken ct) =>
        {
            var summary = await companyService.GetPlatformSummaryAsync(ct);
            return Results.Ok(summary);
        })
        .WithName("GetPlatformDashboardSummary")
        .Produces<PlatformDashboardSummaryDto>(StatusCodes.Status200OK);

        return endpoints;
    }
}

