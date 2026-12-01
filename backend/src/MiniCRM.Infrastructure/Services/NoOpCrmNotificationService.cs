using MiniCRM.Application.Announcements.Models;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.Notifications.Models;

namespace MiniCRM.Infrastructure.Services;

public class NoOpCrmNotificationService : ICrmNotificationService
{
    public Task PublishLeadCreatedAsync(Guid companyId, LeadDto lead, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task PublishLeadUpdatedAsync(Guid companyId, LeadDto lead, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task PublishLeadStatusChangedAsync(Guid companyId, LeadStatusChangedNotification notification, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task PublishLeadActivityAddedAsync(Guid companyId, LeadActivityDto activity, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task PublishLeadCommentAddedAsync(Guid companyId, CommentDto comment, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task PublishMessageReceivedAsync(Guid companyId, MessageDto message, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task PublishAnnouncementNotificationAsync(Guid companyId, Guid userId, NotificationDto notification, CancellationToken cancellationToken = default)
        => Task.CompletedTask;
}

