using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Api.Hubs;
using MiniCRM.Application.Announcements.Models;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.Notifications.Models;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Api.Services;

/// <summary>
/// Publishes real-time events. Lead-scoped events go to the company's admins plus the lead's
/// current assignee only, mirroring the REST rule that Employees only see leads assigned to them.
/// </summary>
public class CrmNotificationService : ICrmNotificationService
{
    private readonly IHubContext<CrmHub, ICrmHubClient> _hubContext;
    private readonly MiniCrmDbContext _db;
    private readonly ILogger<CrmNotificationService> _logger;

    public CrmNotificationService(
        IHubContext<CrmHub, ICrmHubClient> hubContext,
        MiniCrmDbContext db,
        ILogger<CrmNotificationService> logger)
    {
        _hubContext = hubContext;
        _db = db;
        _logger = logger;
    }

    public async Task PublishLeadCreatedAsync(Guid companyId, LeadDto lead, CancellationToken cancellationToken = default)
    {
        _logger.LogDebug("Broadcasting LeadCreated for lead {LeadId} in company {CompanyId}", lead.Id, companyId);
        var clients = await AudienceForAssigneeAsync(companyId, lead.AssignedToUserId, cancellationToken);
        await clients.LeadCreated(lead);
    }

    public async Task PublishLeadUpdatedAsync(Guid companyId, LeadDto lead, CancellationToken cancellationToken = default)
    {
        _logger.LogDebug("Broadcasting LeadUpdated for lead {LeadId} in company {CompanyId}", lead.Id, companyId);
        var clients = await AudienceForAssigneeAsync(companyId, lead.AssignedToUserId, cancellationToken);
        await clients.LeadUpdated(lead);
    }

    public async Task PublishLeadStatusChangedAsync(Guid companyId, LeadStatusChangedNotification notification, CancellationToken cancellationToken = default)
    {
        _logger.LogDebug("Broadcasting LeadStatusChanged for lead {LeadId} ({OldStatus} -> {NewStatus}) in company {CompanyId}",
            notification.LeadId, notification.OldStatus, notification.NewStatus, companyId);
        var clients = await AudienceForLeadAsync(companyId, notification.LeadId, cancellationToken);
        await clients.LeadStatusChanged(notification);
    }

    public async Task PublishLeadActivityAddedAsync(Guid companyId, LeadActivityDto activity, CancellationToken cancellationToken = default)
    {
        _logger.LogDebug("Broadcasting LeadActivityAdded for lead {LeadId} ({ActionType}) in company {CompanyId}",
            activity.LeadId, activity.ActionType, companyId);
        var clients = await AudienceForLeadAsync(companyId, activity.LeadId, cancellationToken);
        await clients.LeadActivityAdded(activity);
    }

    public async Task PublishLeadCommentAddedAsync(Guid companyId, CommentDto comment, CancellationToken cancellationToken = default)
    {
        _logger.LogDebug("Broadcasting LeadCommentAdded for lead {LeadId} in company {CompanyId}", comment.LeadId, companyId);
        var clients = await AudienceForLeadAsync(companyId, comment.LeadId, cancellationToken);
        await clients.LeadCommentAdded(comment);
    }

    public async Task PublishMessageReceivedAsync(Guid companyId, MessageDto message, CancellationToken cancellationToken = default)
    {
        _logger.LogDebug("Broadcasting WhatsAppMessageReceived for lead {LeadId} in company {CompanyId}", message.LeadId, companyId);
        var clients = await AudienceForLeadAsync(companyId, message.LeadId, cancellationToken);
        await clients.WhatsAppMessageReceived(message);
    }

    public async Task PublishAnnouncementNotificationAsync(Guid companyId, Guid userId, NotificationDto notification, CancellationToken cancellationToken = default)
    {
        _logger.LogDebug("Pushing AnnouncementPublished {AnnouncementId} to user {UserId} in company {CompanyId}",
            notification.AnnouncementId, userId, companyId);
        await _hubContext.Clients
            .Group(CrmHub.GetCompanyUserGroupName(companyId, userId))
            .AnnouncementPublished(notification);
    }

    private async Task<ICrmHubClient> AudienceForLeadAsync(Guid companyId, Guid leadId, CancellationToken ct)
    {
        // Bypass the request's Employee visibility filter: we need the true assignee to route the event.
        var assignedToUserId = await _db.Leads
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Where(l => l.CompanyId == companyId && l.LeadId == leadId)
            .Select(l => l.AssignedToUserId)
            .FirstOrDefaultAsync(ct);

        return await AudienceForAssigneeAsync(companyId, assignedToUserId, ct);
    }

    private async Task<ICrmHubClient> AudienceForAssigneeAsync(Guid companyId, Guid? assignedToUserId, CancellationToken ct)
    {
        var groups = new List<string> { CrmHub.GetCompanyAdminsGroupName(companyId) };
        if (assignedToUserId.HasValue && assignedToUserId.Value != Guid.Empty)
        {
            // An admin assignee is already in the admins group; adding their user group would
            // deliver the same event twice to their connection.
            var assigneeIsAdmin = await _db.CompanyUsers
                .IgnoreQueryFilters()
                .AsNoTracking()
                .AnyAsync(cu => cu.CompanyId == companyId &&
                                cu.UserId == assignedToUserId.Value &&
                                cu.Role == CompanyRole.Admin, ct);

            if (!assigneeIsAdmin)
            {
                groups.Add(CrmHub.GetCompanyUserGroupName(companyId, assignedToUserId.Value));
            }
        }

        return _hubContext.Clients.Groups(groups);
    }
}
