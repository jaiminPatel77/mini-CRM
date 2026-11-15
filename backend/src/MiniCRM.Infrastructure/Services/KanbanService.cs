using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Kanban.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class KanbanService : IKanbanService
{
    private readonly MiniCrmDbContext _db;
    private readonly ITenantContext _tenantContext;

    public KanbanService(MiniCrmDbContext db, ITenantContext tenantContext)
    {
        _db = db;
        _tenantContext = tenantContext;
    }

    public async Task<KanbanSummaryDto> GetSummaryAsync(KanbanFilterParams filter, CancellationToken ct = default)
    {
        EnsureTenantContext();

        var query = ApplyFilters(_db.Leads.AsNoTracking(), filter);

        var counts = await query
            .GroupBy(l => l.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        var allStatuses = new[]
        {
            LeadStatus.New,
            LeadStatus.Interested,
            LeadStatus.Contacted,
            LeadStatus.FollowUp,
            LeadStatus.Converted,
            LeadStatus.NotInterested
        };

        var countsDict = counts.ToDictionary(c => c.Status, c => c.Count);
        var statusCounts = allStatuses
            .Select(s => new StatusCountDto(s, countsDict.GetValueOrDefault(s, 0)))
            .ToList();

        var totalCount = statusCounts.Sum(s => s.Count);

        return new KanbanSummaryDto(statusCounts, totalCount);
    }

    public async Task<PaginatedResult<KanbanCardDto>> GetCardsByStatusAsync(
        LeadStatus status,
        KanbanFilterParams filter,
        CancellationToken ct = default)
    {
        EnsureTenantContext();

        var query = ApplyFilters(_db.Leads.AsNoTracking().Where(l => l.Status == status), filter);

        var totalCount = await query.CountAsync(ct);

        var pageNumber = Math.Max(1, filter.PageNumber);
        var pageSize = Math.Clamp(filter.PageSize, 1, 50);

        var items = await query
            .OrderByDescending(l => l.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(l => new KanbanCardDto(
                l.LeadId,
                l.CustomerName,
                l.PhoneNumber,
                l.Status,
                l.Source,
                l.AssignedToUserId,
                l.AssignedToUser != null ? l.AssignedToUser.FullName : null,
                l.LastMessage,
                l.LastMessageAt,
                l.Comments.Count,
                l.Version,
                l.CreatedAt
            ))
            .ToListAsync(ct);

        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

        return new PaginatedResult<KanbanCardDto>(
            Items: items,
            TotalCount: totalCount,
            PageNumber: pageNumber,
            PageSize: pageSize,
            TotalPages: totalPages
        );
    }

    private static IQueryable<Lead> ApplyFilters(IQueryable<Lead> query, KanbanFilterParams filter)
    {
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim().ToLower();
            query = query.Where(l =>
                l.CustomerName.ToLower().Contains(search) ||
                (l.PhoneNumber != null && l.PhoneNumber.Contains(search)));
        }

        if (filter.AssignedToUserId.HasValue)
        {
            query = query.Where(l => l.AssignedToUserId == filter.AssignedToUserId.Value);
        }

        if (filter.DateFrom.HasValue)
        {
            query = query.Where(l => l.CreatedAt >= filter.DateFrom.Value);
        }

        if (filter.DateTo.HasValue)
        {
            query = query.Where(l => l.CreatedAt <= filter.DateTo.Value);
        }

        return query;
    }

    private void EnsureTenantContext()
    {
        if (!_tenantContext.HasTenant)
        {
            throw new InvalidOperationException("Operation requires an active tenant context.");
        }
    }
}

