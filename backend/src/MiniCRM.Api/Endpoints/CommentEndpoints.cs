using System.Security.Claims;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Api.Endpoints;

public static class CommentEndpoints
{
    public static IEndpointRouteBuilder MapCommentEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/leads/{leadId:guid}/comments")
            .RequireAuthorization("RequireCompanyMember")
            .WithTags("Lead Comments");

        // GET /api/v1/leads/{leadId}/comments
        group.MapGet("/", async (
            Guid leadId,
            int? limit,
            ICommentService commentService,
            CancellationToken ct) =>
        {
            var comments = await commentService.GetCommentsByLeadIdAsync(leadId, Math.Clamp(limit ?? 50, 1, 200), ct);
            return Results.Ok(comments);
        });

        // POST /api/v1/leads/{leadId}/comments
        group.MapPost("/", async (
            Guid leadId,
            CreateCommentRequest request,
            ClaimsPrincipal user,
            ICommentService commentService,
            CancellationToken ct) =>
        {
            var userId = GetUserId(user);
            if (!userId.HasValue)
            {
                return Results.Unauthorized();
            }

            try
            {
                var comment = await commentService.CreateCommentAsync(leadId, request, userId.Value, ct);
                return Results.Created($"/api/v1/leads/{leadId}/comments/{comment.CommentId}", comment);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
            catch (KeyNotFoundException ex)
            {
                return Results.NotFound(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        });

        // GET /api/v1/comments/recent  (team notes feed for the Comments page)
        app.MapGet("/api/v1/comments/recent", async (
            int? limit,
            ICommentService commentService,
            CancellationToken ct) =>
        {
            var comments = await commentService.GetRecentCommentsAsync(Math.Clamp(limit ?? 50, 1, 200), ct);
            return Results.Ok(comments);
        })
        .RequireAuthorization("RequireCompanyMember")
        .WithTags("Lead Comments");

        return app;
    }

    private static Guid? GetUserId(ClaimsPrincipal principal)
    {
        var val = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(val, out var id) ? id : null;
    }
}

