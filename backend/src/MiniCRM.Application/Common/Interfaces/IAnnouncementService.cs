using MiniCRM.Application.Announcements.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface IAnnouncementService
{
    Task<AnnouncementPreviewDto> PreviewRecipientsAsync(CreateAnnouncementRequest request, CancellationToken ct = default);
    Task<AnnouncementDto> CreateAndPublishAsync(CreateAnnouncementRequest request, Guid createdByUserId, CancellationToken ct = default);
    Task<IReadOnlyList<AnnouncementDto>> GetPlatformAnnouncementsAsync(CancellationToken ct = default);
    Task<bool> RevokeAnnouncementAsync(Guid announcementId, CancellationToken ct = default);
    Task<IReadOnlyList<NotificationDto>> GetUserNotificationsAsync(Guid userId, CancellationToken ct = default);
    Task<bool> MarkNotificationAsReadAsync(Guid notificationId, Guid userId, CancellationToken ct = default);
    Task<int> MarkAllNotificationsAsReadAsync(Guid userId, CancellationToken ct = default);
    Task<int> GetUnreadNotificationCountAsync(Guid userId, CancellationToken ct = default);
}

