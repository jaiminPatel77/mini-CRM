namespace MiniCRM.Application.Notifications.Models;

public record LeadStatusChangedNotification(
    Guid LeadId,
    int OldStatus,
    int NewStatus,
    int Version,
    string? UpdatedByUserName,
    string Source,
    DateTime ChangedAtUtc);

