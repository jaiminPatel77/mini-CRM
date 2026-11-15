using MiniCRM.Application.Announcements.Models;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.Notifications.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface ICrmHubClient
{
    Task LeadCreated(LeadDto lead);
    Task LeadUpdated(LeadDto lead);
    Task LeadStatusChanged(LeadStatusChangedNotification notification);
    Task LeadActivityAdded(LeadActivityDto activity);
    Task LeadCommentAdded(CommentDto comment);
    Task WhatsAppMessageReceived(MessageDto message);
    Task AnnouncementPublished(NotificationDto notification);
}

