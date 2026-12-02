using System.Security.Claims;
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
            bool? assignedOnly,
            int? utcOffsetMinutes,
            ClaimsPrincipal user,
            IDashboardService dashboardService,
            CancellationToken ct) =>
        {
            var userId = GetUserId(user);
            // Clamp to real-world offsets (UTC-14:00 .. UTC+14:00)
            var offset = Math.Clamp(utcOffsetMinutes ?? 0, -14 * 60, 14 * 60);
            var summary = await dashboardService.GetSummaryAsync(assignedOnly ?? false, userId, offset, ct);
            return Results.Ok(summary);
        });

        // GET /api/v1/dashboard/recent-leads
        group.MapGet("/recent-leads", async (
            int? limit,
            bool? assignedOnly,
            ClaimsPrincipal user,
            IDashboardService dashboardService,
            CancellationToken ct) =>
        {
            var userId = GetUserId(user);
            var leads = await dashboardService.GetRecentLeadsAsync(Math.Clamp(limit ?? 10, 1, 100), assignedOnly ?? false, userId, ct);
            return Results.Ok(leads);
        });

        // GET /api/v1/dashboard/recent-activities
        group.MapGet("/recent-activities", async (
            int? limit,
            IDashboardService dashboardService,
            CancellationToken ct) =>
        {
            var activities = await dashboardService.GetRecentActivitiesAsync(Math.Clamp(limit ?? 15, 1, 100), ct);
            return Results.Ok(activities);
        });

        // GET /api/v1/dashboard/employee-performance
        group.MapGet("/employee-performance", async (
            IDashboardService dashboardService,
            CancellationToken ct) =>
        {
            var performance = await dashboardService.GetEmployeePerformanceAsync(ct);
            return Results.Ok(performance);
        });

        return app;
    }

    private static Guid? GetUserId(ClaimsPrincipal principal)
    {
        var val = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(val, out var id) ? id : null;
    }
}

