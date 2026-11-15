using MiniCRM.Application.Dashboard.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface IDashboardService
{
    Task<DashboardSummaryDto> GetSummaryAsync(CancellationToken ct = default);
    Task<IReadOnlyList<RecentLeadDto>> GetRecentLeadsAsync(int limit = 10, CancellationToken ct = default);
    Task<IReadOnlyList<RecentActivityDto>> GetRecentActivitiesAsync(int limit = 15, CancellationToken ct = default);
}

