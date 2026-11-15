using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Api.Endpoints;

public static class DashboardEndpoints
{
    public static IEndpointRouteBuilder MapDashboardEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/dashboard")
            .RequireAuthorization("RequireCompanyMember")
            .WithTags("Dashboard");

        // GET /api/v1/dashboard/summary
        group.MapGet("/summary", async (
            IDashboardService dashboardService,
            CancellationToken ct) =>
        {
            var summary = await dashboardService.GetSummaryAsync(ct);
            return Results.Ok(summary);
        });

        // GET /api/v1/dashboard/recent-leads
        group.MapGet("/recent-leads", async (
            int? limit,
            IDashboardService dashboardService,
            CancellationToken ct) =>
        {
            var leads = await dashboardService.GetRecentLeadsAsync(limit ?? 10, ct);
            return Results.Ok(leads);
        });

        // GET /api/v1/dashboard/recent-activities
        group.MapGet("/recent-activities", async (
            int? limit,
            IDashboardService dashboardService,
            CancellationToken ct) =>
        {
            var activities = await dashboardService.GetRecentActivitiesAsync(limit ?? 15, ct);
            return Results.Ok(activities);
        });

        return app;
    }
}

