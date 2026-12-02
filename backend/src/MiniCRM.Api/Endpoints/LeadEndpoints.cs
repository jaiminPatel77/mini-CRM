using System.Security.Claims;
using MiniCRM.Application.Common.Exceptions;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Api.Endpoints;

public static class LeadEndpoints
{
    public static IEndpointRouteBuilder MapLeadEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/leads")
            .RequireAuthorization("RequireCompanyMember")
            .WithTags("Leads");

        // GET /api/v1/leads
        group.MapGet("/", async (
            string? search,
            LeadStatus? status,
            Guid? assignedToUserId,
            DateTime? dateFrom,
            DateTime? dateTo,
            int? pageNumber,
            int? pageSize,
            string? sortBy,
            bool? sortDescending,
            ILeadService leadService,
            CancellationToken ct) =>
        {
            var filter = new LeadFilterParams
            {
                Search = search,
                Status = status,
                AssignedToUserId = assignedToUserId,
                DateFrom = dateFrom,
                DateTo = dateTo,
                PageNumber = pageNumber ?? 1,
                PageSize = pageSize ?? 20,
                SortBy = sortBy,
                SortDescending = sortDescending ?? true
            };

            var result = await leadService.GetLeadsAsync(filter, ct);
            return Results.Ok(result);
        });

        // POST /api/v1/leads
        group.MapPost("/", async (
            CreateLeadRequest request,
            ClaimsPrincipal user,
            ILeadService leadService,
            CancellationToken ct) =>
        {
            try
            {
                var userId = GetUserId(user);
                var lead = await leadService.CreateLeadAsync(request, userId, ct);
                return Results.Created($"/api/v1/leads/{lead.Id}", lead);
            }
            catch (UnauthorizedAccessException ex)
            {
                return Results.Problem(detail: ex.Message, statusCode: StatusCodes.Status403Forbidden, title: "Forbidden");
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        });

        // GET /api/v1/leads/{id}
        group.MapGet("/{id:guid}", async (
            Guid id,
            ILeadService leadService,
            CancellationToken ct) =>
        {
            var lead = await leadService.GetLeadByIdAsync(id, ct);
            return lead != null ? Results.Ok(lead) : Results.NotFound();
        });

        // PATCH /api/v1/leads/{id}
        group.MapPatch("/{id:guid}", async (
            Guid id,
            UpdateLeadRequest request,
            ClaimsPrincipal user,
            ILeadService leadService,
            CancellationToken ct) =>
        {
            try
            {
                var userId = GetUserId(user);
                var updated = await leadService.UpdateLeadAsync(id, request, userId, ct);
                return Results.Ok(updated);
            }
            catch (ConcurrencyConflictException ex)
            {
                return Results.Conflict(new
                {
                    message = ex.Message,
                    currentVersion = ex.CurrentVersion,
                    expectedVersion = ex.ExpectedVersion
                });
            }
            catch (UnauthorizedAccessException ex)
            {
                return Results.Problem(detail: ex.Message, statusCode: StatusCodes.Status403Forbidden, title: "Forbidden");
            }
            catch (KeyNotFoundException)
            {
                return Results.NotFound();
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        });

        // PATCH /api/v1/leads/{id}/assignee
        group.MapPatch("/{id:guid}/assignee", async (
            Guid id,
            UpdateLeadAssigneeRequest request,
            ClaimsPrincipal user,
            ILeadService leadService,
            CancellationToken ct) =>
        {
            try
            {
                var userId = GetUserId(user);
                var updated = await leadService.UpdateLeadAssigneeAsync(id, request, userId, ct);
                return Results.Ok(updated);
            }
            catch (ConcurrencyConflictException ex)
            {
                return Results.Conflict(new
                {
                    message = ex.Message,
                    currentVersion = ex.CurrentVersion,
                    expectedVersion = ex.ExpectedVersion
                });
            }
            catch (UnauthorizedAccessException ex)
            {
                return Results.Problem(detail: ex.Message, statusCode: StatusCodes.Status403Forbidden, title: "Forbidden");
            }
            catch (KeyNotFoundException)
            {
                return Results.NotFound();
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        });

        // PATCH /api/v1/leads/{id}/status
        group.MapPatch("/{id:guid}/status", async (
            Guid id,
            UpdateLeadStatusRequest request,
            ClaimsPrincipal user,
            ILeadService leadService,
            CancellationToken ct) =>
        {
            try
            {
                var userId = GetUserId(user);
                var updated = await leadService.UpdateLeadStatusAsync(id, request, userId, ct);
                return Results.Ok(updated);
            }
            catch (ConcurrencyConflictException ex)
            {
                return Results.Conflict(new
                {
                    message = ex.Message,
                    currentVersion = ex.CurrentVersion,
                    expectedVersion = ex.ExpectedVersion
                });
            }
            catch (KeyNotFoundException)
            {
                return Results.NotFound();
            }
        });

        // GET /api/v1/leads/{id}/activities
        group.MapGet("/{id:guid}/activities", async (
            Guid id,
            int? limit,
            ILeadActivityService activityService,
            CancellationToken ct) =>
        {
            var activities = await activityService.GetActivitiesByLeadIdAsync(id, Math.Clamp(limit ?? 50, 1, 200), ct);
            return Results.Ok(activities);
        });

        // GET /api/v1/leads/{id}/messages
        group.MapGet("/{id:guid}/messages", async (
            Guid id,
            int? limit,
            IMessageService messageService,
            CancellationToken ct) =>
        {
            var messages = await messageService.GetMessagesByLeadIdAsync(id, Math.Clamp(limit ?? 50, 1, 200), ct);
            return Results.Ok(messages);
        });

        // POST /api/v1/leads/{id}/messages  (outbound WhatsApp reply; Employees only on their assigned leads)
        group.MapPost("/{id:guid}/messages", async (
            Guid id,
            SendWhatsAppMessageRequest request,
            ClaimsPrincipal user,
            IMessageService messageService,
            CancellationToken ct) =>
        {
            var userId = GetUserId(user);
            if (!userId.HasValue)
            {
                return Results.Unauthorized();
            }

            try
            {
                var message = await messageService.SendWhatsAppReplyAsync(id, request.Body, userId.Value, ct);
                return Results.Created($"/api/v1/leads/{id}/messages/{message.MessageId}", message);
            }
            catch (KeyNotFoundException)
            {
                return Results.NotFound();
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
            catch (WhatsAppSendException ex)
            {
                // Upstream (Meta) rejected the send; surface its reason to the user.
                return Results.Json(new { message = ex.Message }, statusCode: StatusCodes.Status502BadGateway);
            }
        });

        // POST /api/v1/leads/export (Company Admin only)
        group.MapPost("/export", async (
            ExportLeadsRequest request,
            IExcelExportService exportService,
            CancellationToken ct) =>
        {
            var excelBytes = await exportService.ExportLeadsToExcelAsync(request, ct);
            var fileName = $"leads_export_{DateTime.UtcNow:yyyyMMdd_HHmmss}.xlsx";
            return Results.File(
                fileContents: excelBytes,
                contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                fileDownloadName: fileName
            );
        })
        .RequireAuthorization("RequireCompanyAdmin");

        return app;
    }

    private static Guid? GetUserId(ClaimsPrincipal principal)
    {
        var val = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(val, out var id) ? id : null;
    }
}

