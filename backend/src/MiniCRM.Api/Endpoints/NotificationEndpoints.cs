using System.Security.Claims;
using MiniCRM.Application.Announcements.Models;
using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Api.Endpoints;

public static class NotificationEndpoints
{
    public static IEndpointRouteBuilder MapNotificationEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/notifications")
            .WithTags("User Notifications")
            .RequireAuthorization("RequireCompanyMember");

        group.MapGet("/", async (
            ClaimsPrincipal user,
            IAnnouncementService announcementService,
            CancellationToken ct) =>
        {
            var userId = GetUserId(user);
            if (!userId.HasValue)
            {
                return Results.Unauthorized();
            }

            var notifications = await announcementService.GetUserNotificationsAsync(userId.Value, ct);
            return Results.Ok(notifications);
        })
        .WithName("GetUserNotifications")
        .Produces<IReadOnlyList<NotificationDto>>(StatusCodes.Status200OK);

        group.MapGet("/unread-count", async (
            ClaimsPrincipal user,
            IAnnouncementService announcementService,
            CancellationToken ct) =>
        {
            var userId = GetUserId(user);
            if (!userId.HasValue)
            {
                return Results.Unauthorized();
            }

            var count = await announcementService.GetUnreadNotificationCountAsync(userId.Value, ct);
            return Results.Ok(new { unreadCount = count });
        })
        .WithName("GetUnreadNotificationCount")
        .Produces(StatusCodes.Status200OK);

        group.MapPatch("/{id:guid}/read", async (
            Guid id,
            ClaimsPrincipal user,
            IAnnouncementService announcementService,
            CancellationToken ct) =>
        {
            var userId = GetUserId(user);
            if (!userId.HasValue)
            {
                return Results.Unauthorized();
            }

            var success = await announcementService.MarkNotificationAsReadAsync(id, userId.Value, ct);
            if (!success)
            {
                return Results.NotFound(new { message = $"Notification '{id}' not found or already read." });
            }

            return Results.Ok(new { message = "Marked as read." });
        })
        .WithName("MarkNotificationAsRead")
        .Produces(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status404NotFound);

        group.MapPost("/mark-all-read", async (
            ClaimsPrincipal user,
            IAnnouncementService announcementService,
            CancellationToken ct) =>
        {
            var userId = GetUserId(user);
            if (!userId.HasValue)
            {
                return Results.Unauthorized();
            }

            var updatedCount = await announcementService.MarkAllNotificationsAsReadAsync(userId.Value, ct);
            return Results.Ok(new { markedReadCount = updatedCount });
        })
        .WithName("MarkAllNotificationsAsRead")
        .Produces(StatusCodes.Status200OK);

        return endpoints;
    }

    private static Guid? GetUserId(ClaimsPrincipal principal)
    {
        var val = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(val, out var id) ? id : null;
    }
}

