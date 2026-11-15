using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Kanban.Models;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Api.Endpoints;

public static class KanbanEndpoints
{
    public static IEndpointRouteBuilder MapKanbanEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/kanban")
            .RequireAuthorization("RequireCompanyMember")
            .WithTags("Kanban");

        // GET /api/v1/kanban/summary
        group.MapGet("/summary", async (
            string? search,
            Guid? assignedToUserId,
            DateTime? dateFrom,
            DateTime? dateTo,
            IKanbanService kanbanService,
            CancellationToken ct) =>
        {
            var filter = new KanbanFilterParams
            {
                Search = search,
                AssignedToUserId = assignedToUserId,
                DateFrom = dateFrom,
                DateTo = dateTo
            };

            var summary = await kanbanService.GetSummaryAsync(filter, ct);
            return Results.Ok(summary);
        });

        // GET /api/v1/kanban/cards
        group.MapGet("/cards", async (
            LeadStatus status,
            string? search,
            Guid? assignedToUserId,
            DateTime? dateFrom,
            DateTime? dateTo,
            int? pageNumber,
            int? pageSize,
            IKanbanService kanbanService,
            CancellationToken ct) =>
        {
            var filter = new KanbanFilterParams
            {
                Search = search,
                AssignedToUserId = assignedToUserId,
                DateFrom = dateFrom,
                DateTo = dateTo,
                PageNumber = pageNumber ?? 1,
                PageSize = pageSize ?? 20
            };

            var cards = await kanbanService.GetCardsByStatusAsync(status, filter, ct);
            return Results.Ok(cards);
        });

        return app;
    }
}

