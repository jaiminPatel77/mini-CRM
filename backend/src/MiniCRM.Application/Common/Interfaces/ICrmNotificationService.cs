using MiniCRM.Application.Announcements.Models;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.Notifications.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface ICrmNotificationService
{
    Task PublishLeadCreatedAsync(Guid companyId, LeadDto lead, CancellationToken cancellationToken = default);
    Task PublishLeadUpdatedAsync(Guid companyId, LeadDto lead, CancellationToken cancellationToken = default);
    Task PublishLeadStatusChangedAsync(Guid companyId, LeadStatusChangedNotification notification, CancellationToken cancellationToken = default);
    Task PublishLeadActivityAddedAsync(Guid companyId, LeadActivityDto activity, CancellationToken cancellationToken = default);
    Task PublishLeadCommentAddedAsync(Guid companyId, CommentDto comment, CancellationToken cancellationToken = default);
    Task PublishMessageReceivedAsync(Guid companyId, MessageDto message, CancellationToken cancellationToken = default);
    Task PublishAnnouncementNotificationAsync(Guid companyId, Guid userId, NotificationDto notification, CancellationToken cancellationToken = default);
}

