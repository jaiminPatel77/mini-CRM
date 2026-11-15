using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Announcements.Models;

public record CreateAnnouncementRequest(
    string Title,
    string Body,
    AnnouncementPriority Priority = AnnouncementPriority.Standard,
    AnnouncementAudience Audience = AnnouncementAudience.Both,
    AnnouncementTargetScope TargetScope = AnnouncementTargetScope.AllCompanies,
    List<Guid>? TargetCompanyIds = null,
    DateTime? ExpiresAt = null);

public record AnnouncementDto(
    Guid AnnouncementId,
    string Title,
    string Body,
    AnnouncementPriority Priority,
    AnnouncementAudience Audience,
    AnnouncementTargetScope TargetScope,
    Guid CreatedByUserId,
    DateTime? PublishedAt,
    DateTime? ExpiresAt,
    AnnouncementStatus Status,
    int TargetCompanyCount,
    int TotalDeliveredCount,
    int TotalReadCount,
    DateTime CreatedAt);

public record NotificationDto(
    Guid NotificationId,
    Guid AnnouncementId,
    string Title,
    string Body,
    AnnouncementPriority Priority,
    bool IsRead,
    DateTime? ReadAtUtc,
    DateTime CreatedAt);

public record AnnouncementPreviewDto(
    int TargetCompanyCount,
    int EstimatedRecipientCount);

