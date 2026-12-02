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

    public async Task<DashboardSummaryDto> GetSummaryAsync(bool assignedOnly = false, Guid? currentUserId = null, CancellationToken ct = default)
        => await GetSummaryAsync(assignedOnly, currentUserId, 0, ct);

    /// <param name="utcOffsetMinutes">Caller's timezone offset, so "today"/"this week" follow the user's local calendar.</param>
    public async Task<DashboardSummaryDto> GetSummaryAsync(bool assignedOnly, Guid? currentUserId, int utcOffsetMinutes, CancellationToken ct = default)
    {
        var leadsQuery = _db.Leads.AsQueryable();
        if (assignedOnly && currentUserId.HasValue)
        {
            leadsQuery = leadsQuery.Where(l => l.AssignedToUserId == currentUserId.Value);
        }

        var totalLeads = await leadsQuery.CountAsync(ct);

        var statusCounts = await leadsQuery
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

        // Local midnight of the caller expressed in UTC.
        var offset = TimeSpan.FromMinutes(utcOffsetMinutes);
        var localNow = DateTime.UtcNow + offset;
        var todayStart = DateTime.SpecifyKind(localNow.Date - offset, DateTimeKind.Utc);
        var weekStart = todayStart.AddDays(-(int)localNow.DayOfWeek);

        var leadsToday = await leadsQuery.CountAsync(l => l.CreatedAt >= todayStart, ct);
        var leadsThisWeek = await leadsQuery.CountAsync(l => l.CreatedAt >= weekStart, ct);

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

    public async Task<IReadOnlyList<RecentLeadDto>> GetRecentLeadsAsync(int limit = 10, bool assignedOnly = false, Guid? currentUserId = null, CancellationToken ct = default)
    {
        var query = _db.Leads.AsNoTracking().Include(l => l.AssignedToUser).AsQueryable();
        if (assignedOnly && currentUserId.HasValue)
        {
            query = query.Where(l => l.AssignedToUserId == currentUserId.Value);
        }

        var leads = await query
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

    public async Task<IReadOnlyList<EmployeePerformanceDto>> GetEmployeePerformanceAsync(CancellationToken ct = default)
    {
        var members = await _db.CompanyUsers
            .Include(cu => cu.User)
            .Where(cu => cu.IsActive)
            .ToListAsync(ct);

        var userIds = members.Select(m => m.UserId).ToList();

        var leadStats = await _db.Leads
            .Where(l => l.AssignedToUserId != null && userIds.Contains(l.AssignedToUserId.Value))
            .GroupBy(l => l.AssignedToUserId!.Value)
            .Select(g => new
            {
                UserId = g.Key,
                Total = g.Count(),
                Converted = g.Count(l => l.Status == LeadStatus.Converted)
            })
            .ToDictionaryAsync(x => x.UserId, ct);

        return members.Select(m =>
        {
            var stats = leadStats.GetValueOrDefault(m.UserId);
            var total = stats?.Total ?? 0;
            var conv = stats?.Converted ?? 0;
            var rate = total > 0 ? Math.Round((double)conv / total * 100, 1) : 0.0;

            return new EmployeePerformanceDto(
                m.UserId,
                m.User?.FullName ?? "Unknown",
                m.User?.Email ?? "",
                m.Role.ToString(),
                total,
                conv,
                rate
            );
        }).OrderByDescending(e => e.LeadsCount).ToList();
    }
}

