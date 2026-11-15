using Microsoft.AspNetCore.SignalR;
using MiniCRM.Api.Hubs;
using MiniCRM.Application.Announcements.Models;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.Notifications.Models;

namespace MiniCRM.Api.Services;

public class CrmNotificationService : ICrmNotificationService
{
    private readonly IHubContext<CrmHub, ICrmHubClient> _hubContext;
    private readonly ILogger<CrmNotificationService> _logger;

    public CrmNotificationService(
        IHubContext<CrmHub, ICrmHubClient> hubContext,
        ILogger<CrmNotificationService> logger)
    {
        _hubContext = hubContext;
        _logger = logger;
    }

    public async Task PublishLeadCreatedAsync(Guid companyId, LeadDto lead, CancellationToken cancellationToken = default)
    {
        var group = CrmHub.GetCompanyGroupName(companyId);
        _logger.LogDebug("Broadcasting LeadCreated for lead {LeadId} to group {Group}", lead.Id, group);
        await _hubContext.Clients.Group(group).LeadCreated(lead);
    }

    public async Task PublishLeadUpdatedAsync(Guid companyId, LeadDto lead, CancellationToken cancellationToken = default)
    {
        var group = CrmHub.GetCompanyGroupName(companyId);
        _logger.LogDebug("Broadcasting LeadUpdated for lead {LeadId} to group {Group}", lead.Id, group);
        await _hubContext.Clients.Group(group).LeadUpdated(lead);
    }

    public async Task PublishLeadStatusChangedAsync(Guid companyId, LeadStatusChangedNotification notification, CancellationToken cancellationToken = default)
    {
        var group = CrmHub.GetCompanyGroupName(companyId);
        _logger.LogDebug("Broadcasting LeadStatusChanged for lead {LeadId} ({OldStatus} -> {NewStatus}) to group {Group}",
            notification.LeadId, notification.OldStatus, notification.NewStatus, group);
        await _hubContext.Clients.Group(group).LeadStatusChanged(notification);
    }

    public async Task PublishLeadActivityAddedAsync(Guid companyId, LeadActivityDto activity, CancellationToken cancellationToken = default)
    {
        var group = CrmHub.GetCompanyGroupName(companyId);
        _logger.LogDebug("Broadcasting LeadActivityAdded for lead {LeadId} ({ActionType}) to group {Group}",
            activity.LeadId, activity.ActionType, group);
        await _hubContext.Clients.Group(group).LeadActivityAdded(activity);
    }

    public async Task PublishLeadCommentAddedAsync(Guid companyId, CommentDto comment, CancellationToken cancellationToken = default)
    {
        var group = CrmHub.GetCompanyGroupName(companyId);
        _logger.LogDebug("Broadcasting LeadCommentAdded for lead {LeadId} to group {Group}", comment.LeadId, group);
        await _hubContext.Clients.Group(group).LeadCommentAdded(comment);
    }

    public async Task PublishMessageReceivedAsync(Guid companyId, MessageDto message, CancellationToken cancellationToken = default)
    {
        var group = CrmHub.GetCompanyGroupName(companyId);
        _logger.LogDebug("Broadcasting WhatsAppMessageReceived for lead {LeadId} to group {Group}", message.LeadId, group);
        await _hubContext.Clients.Group(group).WhatsAppMessageReceived(message);
    }

    public async Task PublishAnnouncementNotificationAsync(Guid companyId, NotificationDto notification, CancellationToken cancellationToken = default)
    {
        var group = CrmHub.GetCompanyGroupName(companyId);
        _logger.LogInformation("Broadcasting AnnouncementPublished {AnnouncementId} to group {Group}", notification.AnnouncementId, group);
        await _hubContext.Clients.Group(group).AnnouncementPublished(notification);
    }
}

