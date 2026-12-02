using System.Net;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Announcements.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class AnnouncementService : IAnnouncementService
{
    private readonly MiniCrmDbContext _dbContext;
    private readonly ICrmNotificationService _notificationService;

    public AnnouncementService(
        MiniCrmDbContext dbContext,
        ICrmNotificationService notificationService)
    {
        _dbContext = dbContext;
        _notificationService = notificationService;
    }

    public async Task<AnnouncementPreviewDto> PreviewRecipientsAsync(CreateAnnouncementRequest request, CancellationToken ct = default)
    {
        var targetCompanyIds = await ResolveTargetCompanyIdsAsync(request, ct);
        var recipientCount = await CountEligibleRecipientsAsync(targetCompanyIds, request.Audience, ct);

        return new AnnouncementPreviewDto(targetCompanyIds.Count, recipientCount);
    }

    public async Task<AnnouncementDto> CreateAndPublishAsync(CreateAnnouncementRequest request, Guid createdByUserId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
        {
            throw new InvalidOperationException("Announcement title cannot be empty.");
        }

        if (string.IsNullOrWhiteSpace(request.Body))
        {
            throw new InvalidOperationException("Announcement body cannot be empty.");
        }

        // Basic XSS sanitization: strip script tags & html-encode
        var sanitizedTitle = WebUtility.HtmlEncode(request.Title.Trim());
        var sanitizedBody = WebUtility.HtmlEncode(request.Body.Trim());

        var announcement = new Announcement
        {
            AnnouncementId = Guid.NewGuid(),
            Title = sanitizedTitle,
            Body = sanitizedBody,
            Priority = request.Priority,
            Audience = request.Audience,
            TargetScope = request.TargetScope,
            CreatedByUserId = createdByUserId,
            PublishedAt = DateTime.UtcNow,
            ExpiresAt = request.ExpiresAt,
            Status = AnnouncementStatus.Published,
            CreatedAt = DateTime.UtcNow
        };

        var targetCompanyIds = await ResolveTargetCompanyIdsAsync(request, ct);

        if (request.TargetScope == AnnouncementTargetScope.SelectedCompanies)
        {
            foreach (var companyId in targetCompanyIds)
            {
                announcement.CompanyTargets.Add(new AnnouncementCompanyTarget
                {
                    AnnouncementId = announcement.AnnouncementId,
                    CompanyId = companyId
                });
            }
        }

        _dbContext.Announcements.Add(announcement);

        // Materialize recipient notifications
        var eligibleUsers = await GetEligibleRecipientsAsync(targetCompanyIds, request.Audience, ct);
        var now = DateTime.UtcNow;

        var createdNotifications = new List<UserNotification>(eligibleUsers.Count);
        foreach (var cu in eligibleUsers)
        {
            var notification = new UserNotification
            {
                NotificationId = Guid.NewGuid(),
                AnnouncementId = announcement.AnnouncementId,
                UserId = cu.UserId,
                CompanyId = cu.CompanyId,
                IsRead = false,
                CreatedAt = now
            };

            _dbContext.UserNotifications.Add(notification);
            createdNotifications.Add(notification);
        }

        await _dbContext.SaveChangesAsync(ct);

        // Push each recipient their own notification (real NotificationId so "mark as read" works),
        // only to that user's connection group. Broadcasting to the whole company group would leak
        // AdminOnly announcements to Employees (and vice versa).
        foreach (var n in createdNotifications)
        {
            var notificationDto = new NotificationDto(
                n.NotificationId,
                announcement.AnnouncementId,
                announcement.Title,
                announcement.Body,
                announcement.Priority,
                false,
                null,
                now);

            await _notificationService.PublishAnnouncementNotificationAsync(n.CompanyId, n.UserId, notificationDto, ct);
        }

        return new AnnouncementDto(
            announcement.AnnouncementId,
            announcement.Title,
            announcement.Body,
            announcement.Priority,
            announcement.Audience,
            announcement.TargetScope,
            announcement.CreatedByUserId,
            announcement.PublishedAt,
            announcement.ExpiresAt,
            announcement.Status,
            targetCompanyIds.Count,
            eligibleUsers.Count,
            0,
            announcement.CreatedAt);
    }

    public async Task<IReadOnlyList<AnnouncementDto>> GetPlatformAnnouncementsAsync(CancellationToken ct = default)
    {
        // Aggregate counts in SQL: loading every UserNotification row grows with (announcements x users).
        var announcements = await _dbContext.Announcements
            .IgnoreQueryFilters()
            .AsNoTracking()
            .OrderByDescending(a => a.CreatedAt)
            .Select(a => new
            {
                Announcement = a,
                TargetCount = a.CompanyTargets.Count,
                Delivered = a.UserNotifications.Count,
                Read = a.UserNotifications.Count(n => n.IsRead)
            })
            .ToListAsync(ct);

        var totalCompanies = await _dbContext.Companies.IgnoreQueryFilters().CountAsync(c => c.Status == CompanyStatus.Active, ct);

        return announcements.Select(row =>
        {
            var a = row.Announcement;
            var companyCount = a.TargetScope == AnnouncementTargetScope.AllCompanies
                ? totalCompanies
                : row.TargetCount;

            var delivered = row.Delivered;
            var read = row.Read;

            return new AnnouncementDto(
                a.AnnouncementId,
                a.Title,
                a.Body,
                a.Priority,
                a.Audience,
                a.TargetScope,
                a.CreatedByUserId,
                a.PublishedAt,
                a.ExpiresAt,
                a.Status,
                companyCount,
                delivered,
                read,
                a.CreatedAt);
        }).ToList();
    }

    public async Task<bool> RevokeAnnouncementAsync(Guid announcementId, CancellationToken ct = default)
    {
        var announcement = await _dbContext.Announcements
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(a => a.AnnouncementId == announcementId, ct);

        if (announcement == null) return false;

        announcement.Status = AnnouncementStatus.Revoked;
        announcement.UpdatedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync(ct);
        return true;
    }

    public async Task<IReadOnlyList<NotificationDto>> GetUserNotificationsAsync(Guid userId, CancellationToken ct = default)
    {
        var notifications = await _dbContext.UserNotifications
            .Where(n => n.UserId == userId)
            .Include(n => n.Announcement)
            .OrderByDescending(n => n.CreatedAt)
            .Take(30)
            .ToListAsync(ct);

        return notifications.Select(n => new NotificationDto(
            n.NotificationId,
            n.AnnouncementId,
            n.Announcement?.Title ?? "Platform Notice",
            n.Announcement?.Body ?? string.Empty,
            n.Announcement?.Priority ?? AnnouncementPriority.Standard,
            n.IsRead,
            n.ReadAtUtc,
            n.CreatedAt)).ToList();
    }

    public async Task<bool> MarkNotificationAsReadAsync(Guid notificationId, Guid userId, CancellationToken ct = default)
    {
        var notification = await _dbContext.UserNotifications
            .FirstOrDefaultAsync(n => n.NotificationId == notificationId && n.UserId == userId, ct);

        if (notification == null) return false;

        notification.IsRead = true;
        notification.ReadAtUtc = DateTime.UtcNow;
        notification.UpdatedAt = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync(ct);
        return true;
    }

    public async Task<int> MarkAllNotificationsAsReadAsync(Guid userId, CancellationToken ct = default)
    {
        var unreadNotifications = await _dbContext.UserNotifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ToListAsync(ct);

        var now = DateTime.UtcNow;
        foreach (var n in unreadNotifications)
        {
            n.IsRead = true;
            n.ReadAtUtc = now;
            n.UpdatedAt = now;
        }

        await _dbContext.SaveChangesAsync(ct);
        return unreadNotifications.Count;
    }

    public async Task<int> GetUnreadNotificationCountAsync(Guid userId, CancellationToken ct = default)
    {
        return await _dbContext.UserNotifications
            .CountAsync(n => n.UserId == userId && !n.IsRead, ct);
    }

    private async Task<List<Guid>> ResolveTargetCompanyIdsAsync(CreateAnnouncementRequest request, CancellationToken ct)
    {
        if (request.TargetScope == AnnouncementTargetScope.AllCompanies)
        {
            return await _dbContext.Companies
                .IgnoreQueryFilters()
                .Where(c => c.Status == CompanyStatus.Active)
                .Select(c => c.CompanyId)
                .ToListAsync(ct);
        }

        if (request.TargetCompanyIds == null || request.TargetCompanyIds.Count == 0)
        {
            throw new InvalidOperationException("At least one company must be selected when scope is 'SelectedCompanies'.");
        }

        var validCompanyIds = await _dbContext.Companies
            .IgnoreQueryFilters()
            .Where(c => request.TargetCompanyIds.Contains(c.CompanyId) && c.Status == CompanyStatus.Active)
            .Select(c => c.CompanyId)
            .ToListAsync(ct);

        return validCompanyIds;
    }

    private async Task<int> CountEligibleRecipientsAsync(List<Guid> companyIds, AnnouncementAudience audience, CancellationToken ct)
    {
        var query = _dbContext.CompanyUsers
            .IgnoreQueryFilters()
            .Where(cu => companyIds.Contains(cu.CompanyId) && cu.IsActive);

        if (audience == AnnouncementAudience.AdminOnly)
            query = query.Where(cu => cu.Role == CompanyRole.Admin);
        else if (audience == AnnouncementAudience.EmployeeOnly)
            query = query.Where(cu => cu.Role == CompanyRole.Employee);

        return await query.CountAsync(ct);
    }

    private async Task<List<CompanyUser>> GetEligibleRecipientsAsync(List<Guid> companyIds, AnnouncementAudience audience, CancellationToken ct)
    {
        var query = _dbContext.CompanyUsers
            .IgnoreQueryFilters()
            .Where(cu => companyIds.Contains(cu.CompanyId) && cu.IsActive);

        if (audience == AnnouncementAudience.AdminOnly)
            query = query.Where(cu => cu.Role == CompanyRole.Admin);
        else if (audience == AnnouncementAudience.EmployeeOnly)
            query = query.Where(cu => cu.Role == CompanyRole.Employee);

        return await query.ToListAsync(ct);
    }
}

