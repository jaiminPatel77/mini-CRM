using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class CommentService : ICommentService
{
    private readonly MiniCrmDbContext _db;
    private readonly ITenantContext _tenantContext;
    private readonly ILeadActivityService _activityService;
    private readonly ICrmNotificationService _notificationService;

    public CommentService(
        MiniCrmDbContext db,
        ITenantContext tenantContext,
        ILeadActivityService activityService,
        ICrmNotificationService notificationService)
    {
        _db = db;
        _tenantContext = tenantContext;
        _activityService = activityService;
        _notificationService = notificationService;
    }

    public async Task<IReadOnlyList<CommentDto>> GetCommentsByLeadIdAsync(
        Guid leadId,
        int limit = 50,
        CancellationToken ct = default)
    {
        EnsureTenantContext();

        var comments = await _db.LeadComments
            .AsNoTracking()
            .Include(c => c.AuthorUser)
            .Where(c => c.LeadId == leadId)
            .OrderByDescending(c => c.CreatedAt)
            .Take(limit)
            .ToListAsync(ct);

        return comments.Select(c => new CommentDto(
            CommentId: c.CommentId,
            LeadId: c.LeadId,
            AuthorUserId: c.AuthorUserId,
            AuthorUserName: c.AuthorUser.FullName,
            Body: c.Body,
            CreatedAt: c.CreatedAt
        )).ToList();
    }

    public async Task<IReadOnlyList<RecentCommentDto>> GetRecentCommentsAsync(int limit = 50, CancellationToken ct = default)
    {
        EnsureTenantContext();

        // Single projected query (served by IX_LeadComments_CompanyId_CreatedAt); query filters scope it to the
        // tenant and, for Employees, to comments on their assigned leads.
        return await _db.LeadComments
            .AsNoTracking()
            .OrderByDescending(c => c.CreatedAt)
            .Take(limit)
            .Select(c => new RecentCommentDto(
                c.CommentId,
                c.LeadId,
                c.Lead.CustomerName,
                c.AuthorUserId,
                c.AuthorUser.FullName,
                c.Body,
                c.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task<CommentDto> CreateCommentAsync(
        Guid leadId,
        CreateCommentRequest request,
        Guid authorUserId,
        CancellationToken ct = default)
    {
        EnsureTenantContext();

        if (string.IsNullOrWhiteSpace(request.Body))
        {
            throw new ArgumentException("Comment body cannot be empty.", nameof(request.Body));
        }

        var trimmedBody = request.Body.Trim();
        if (trimmedBody.Length > 2000)
        {
            throw new ArgumentException("Comment body cannot exceed 2,000 characters.", nameof(request.Body));
        }

        var lead = await _db.Leads.FirstOrDefaultAsync(l => l.LeadId == leadId, ct);
        if (lead == null)
        {
            throw new KeyNotFoundException($"Lead with ID '{leadId}' was not found.");
        }

        var companyId = _tenantContext.CurrentCompanyId!.Value;

        // Verify author user is an active member of this company
        var isMember = await _db.CompanyUsers.AnyAsync(cu =>
            cu.CompanyId == companyId &&
            cu.UserId == authorUserId &&
            cu.IsActive, ct);

        if (!isMember)
        {
            throw new InvalidOperationException("Author is not an active member of this company.");
        }

        var authorUser = await _db.Users.FindAsync([authorUserId], ct);
        if (authorUser == null)
        {
            throw new KeyNotFoundException($"Author user with ID '{authorUserId}' was not found.");
        }

        var comment = new LeadComment
        {
            CompanyId = companyId,
            LeadId = leadId,
            AuthorUserId = authorUserId,
            Body = trimmedBody,
            CreatedAt = DateTime.UtcNow
        };

        await _db.LeadComments.AddAsync(comment, ct);

        // Record CommentAdded activity
        await _activityService.LogActivityAsync(
            leadId,
            ActivityActionType.CommentAdded,
            oldValue: null,
            newValue: trimmedBody.Length <= 60 ? trimmedBody : trimmedBody[..60] + "...",
            actorUserId: authorUserId,
            metadataJson: JsonSerializer.Serialize(new { commentId = comment.CommentId, length = trimmedBody.Length }),
            ct: ct);

        await _db.SaveChangesAsync(ct);

        var dto = new CommentDto(
            CommentId: comment.CommentId,
            LeadId: comment.LeadId,
            AuthorUserId: authorUser.UserId,
            AuthorUserName: authorUser.FullName,
            Body: comment.Body,
            CreatedAt: comment.CreatedAt
        );

        await _notificationService.PublishLeadCommentAddedAsync(companyId, dto, ct);

        var latestActivities = await _activityService.GetActivitiesByLeadIdAsync(leadId, 1, ct);
        if (latestActivities != null && latestActivities.Count > 0)
        {
            await _notificationService.PublishLeadActivityAddedAsync(companyId, latestActivities[0], ct);
        }

        return dto;
    }

    private void EnsureTenantContext()
    {
        if (!_tenantContext.HasTenant)
        {
            throw new InvalidOperationException("Operation requires an active tenant context.");
        }
    }
}

