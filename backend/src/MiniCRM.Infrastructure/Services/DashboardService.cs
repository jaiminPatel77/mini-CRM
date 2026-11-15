using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Dashboard.Models;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class DashboardService : IDashboardService
{
    private readonly MiniCrmDbContext _db;

    public DashboardService(MiniCrmDbContext db)
    {
        _db = db;
    }

    public async Task<DashboardSummaryDto> GetSummaryAsync(CancellationToken ct = default)
    {
        var totalLeads = await _db.Leads.CountAsync(ct);

        var statusCounts = await _db.Leads
            .GroupBy(l => l.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Status, x => x.Count, ct);

        int GetCount(LeadStatus status) => statusCounts.GetValueOrDefault(status, 0);

        var newCount = GetCount(LeadStatus.New);
        var interestedCount = GetCount(LeadStatus.Interested);
        var contactedCount = GetCount(LeadStatus.Contacted);
        var followUpCount = GetCount(LeadStatus.FollowUp);
        var convertedCount = GetCount(LeadStatus.Converted);
        var notInterestedCount = GetCount(LeadStatus.NotInterested);

        var conversionRate = totalLeads > 0
            ? Math.Round((double)convertedCount / totalLeads * 100, 1)
            : 0.0;

        var totalMessages = await _db.Messages.CountAsync(ct);
        var unassignedCount = await _db.Leads.CountAsync(l => l.AssignedToUserId == null, ct);

        var now = DateTime.UtcNow;
        var todayStart = now.Date;
        var weekStart = todayStart.AddDays(-(int)now.DayOfWeek);

        var leadsToday = await _db.Leads.CountAsync(l => l.CreatedAt >= todayStart, ct);
        var leadsThisWeek = await _db.Leads.CountAsync(l => l.CreatedAt >= weekStart, ct);

        return new DashboardSummaryDto(
            TotalLeads: totalLeads,
            NewCount: newCount,
            InterestedCount: interestedCount,
            ContactedCount: contactedCount,
            FollowUpCount: followUpCount,
            ConvertedCount: convertedCount,
            NotInterestedCount: notInterestedCount,
            ConversionRate: conversionRate,
            TotalMessages: totalMessages,
            UnassignedLeadsCount: unassignedCount,
            LeadsCreatedToday: leadsToday,
            LeadsCreatedThisWeek: leadsThisWeek
        );
    }

    public async Task<IReadOnlyList<RecentLeadDto>> GetRecentLeadsAsync(int limit = 10, CancellationToken ct = default)
    {
        var leads = await _db.Leads
            .AsNoTracking()
            .Include(l => l.AssignedToUser)
            .OrderByDescending(l => l.CreatedAt)
            .Take(limit)
            .ToListAsync(ct);

        return leads.Select(l => new RecentLeadDto(
            LeadId: l.LeadId,
            CustomerName: l.CustomerName,
            PhoneNumber: l.PhoneNumber,
            Status: l.Status,
            Source: l.Source,
            AssignedToUserName: l.AssignedToUser != null ? l.AssignedToUser.FullName : null,
            LastMessage: l.LastMessage,
            CreatedAt: l.CreatedAt,
            LastMessageAt: l.LastMessageAt
        )).ToList();
    }

    public async Task<IReadOnlyList<RecentActivityDto>> GetRecentActivitiesAsync(int limit = 15, CancellationToken ct = default)
    {
        var activities = await _db.LeadActivities
            .AsNoTracking()
            .Include(a => a.Lead)
            .Include(a => a.ActorUser)
            .OrderByDescending(a => a.CreatedAt)
            .Take(limit)
            .ToListAsync(ct);

        return activities.Select(a => new RecentActivityDto(
            ActivityId: a.ActivityId,
            LeadId: a.LeadId,
            LeadCustomerName: a.Lead != null ? a.Lead.CustomerName : "Unknown Lead",
            ActionType: a.ActionType,
            ActorUserName: a.ActorUser != null ? a.ActorUser.FullName : "System",
            OldValue: a.OldValue,
            NewValue: a.NewValue,
            CreatedAt: a.CreatedAt
        )).ToList();
    }
}

