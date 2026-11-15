using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class LeadActivityService : ILeadActivityService
{
    private readonly MiniCrmDbContext _db;
    private readonly ITenantContext _tenantContext;

    public LeadActivityService(MiniCrmDbContext db, ITenantContext tenantContext)
    {
        _db = db;
        _tenantContext = tenantContext;
    }

    public async Task<IReadOnlyList<LeadActivityDto>> GetActivitiesByLeadIdAsync(
        Guid leadId,
        int limit = 50,
        CancellationToken ct = default)
    {
        var activities = await _db.LeadActivities
            .AsNoTracking()
            .Include(la => la.ActorUser)
            .Where(la => la.LeadId == leadId)
            .OrderByDescending(la => la.CreatedAt)
            .Take(limit)
            .ToListAsync(ct);

        return activities.Select(la => new LeadActivityDto(
            ActivityId: la.ActivityId,
            CompanyId: la.CompanyId,
            LeadId: la.LeadId,
            ActorUserId: la.ActorUserId,
            ActorUserName: la.ActorUser?.FullName,
            ActionType: la.ActionType,
            OldValue: la.OldValue,
            NewValue: la.NewValue,
            MetadataJson: la.MetadataJson,
            CreatedAt: la.CreatedAt
        )).ToList();
    }

    public async Task LogActivityAsync(
        Guid leadId,
        ActivityActionType actionType,
        string? oldValue,
        string? newValue,
        Guid? actorUserId,
        string? metadataJson = null,
        CancellationToken ct = default)
    {
        if (!_tenantContext.HasTenant)
        {
            throw new InvalidOperationException("Cannot log activity without an active tenant context.");
        }

        var activity = new LeadActivity
        {
            CompanyId = _tenantContext.CurrentCompanyId!.Value,
            LeadId = leadId,
            ActorUserId = actorUserId,
            ActionType = actionType,
            OldValue = oldValue,
            NewValue = newValue,
            MetadataJson = metadataJson,
            CreatedAt = DateTime.UtcNow
        };

        await _db.LeadActivities.AddAsync(activity, ct);
    }
}

