using System.Security.Claims;
using MiniCRM.Application.Announcements.Models;
using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Api.Endpoints;

public static class AnnouncementEndpoints
{
    public static IEndpointRouteBuilder MapAnnouncementEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/platform/announcements")
            .WithTags("Platform Announcements")
            .RequireAuthorization("RequirePlatformOwner");

        group.MapPost("/preview", async (
            CreateAnnouncementRequest request,
            IAnnouncementService announcementService,
            CancellationToken ct) =>
        {
            var preview = await announcementService.PreviewRecipientsAsync(request, ct);
            return Results.Ok(preview);
        })
        .WithName("PreviewAnnouncementRecipients")
        .Produces<AnnouncementPreviewDto>(StatusCodes.Status200OK);

        group.MapPost("/", async (
            CreateAnnouncementRequest request,
            ClaimsPrincipal user,
            IAnnouncementService announcementService,
            CancellationToken ct) =>
        {
            var userId = GetUserId(user);
            if (!userId.HasValue)
            {
                return Results.Unauthorized();
            }

            try
            {
                var announcement = await announcementService.CreateAndPublishAsync(request, userId.Value, ct);
                return Results.Created($"/api/v1/platform/announcements/{announcement.AnnouncementId}", announcement);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Results.Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "Announcement Publishing Failed");
            }
        })
        .WithName("CreateAndPublishAnnouncement")
        .Produces<AnnouncementDto>(StatusCodes.Status201Created)
        .ProducesProblem(StatusCodes.Status400BadRequest);

        group.MapGet("/", async (
            IAnnouncementService announcementService,
            CancellationToken ct) =>
        {
            var announcements = await announcementService.GetPlatformAnnouncementsAsync(ct);
            return Results.Ok(announcements);
        })
        .WithName("GetPlatformAnnouncements")
        .Produces<IReadOnlyList<AnnouncementDto>>(StatusCodes.Status200OK);

        group.MapPost("/{id:guid}/revoke", async (
            Guid id,
            IAnnouncementService announcementService,
            CancellationToken ct) =>
        {
            var revoked = await announcementService.RevokeAnnouncementAsync(id, ct);
            if (!revoked)
            {
                return Results.NotFound(new { message = $"Announcement '{id}' not found or already inactive." });
            }

            return Results.Ok(new { message = $"Announcement '{id}' revoked." });
        })
        .WithName("RevokeAnnouncement")
        .Produces(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status404NotFound);

        return endpoints;
    }

    private static Guid? GetUserId(ClaimsPrincipal principal)
    {
        var val = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(val, out var id) ? id : null;
    }
}

