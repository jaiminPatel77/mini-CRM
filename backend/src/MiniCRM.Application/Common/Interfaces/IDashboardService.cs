using MiniCRM.Application.Dashboard.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface IDashboardService
{
    Task<DashboardSummaryDto> GetSummaryAsync(bool assignedOnly = false, Guid? currentUserId = null, CancellationToken ct = default);
    Task<DashboardSummaryDto> GetSummaryAsync(bool assignedOnly, Guid? currentUserId, int utcOffsetMinutes, CancellationToken ct = default);
    Task<IReadOnlyList<RecentLeadDto>> GetRecentLeadsAsync(int limit = 10, bool assignedOnly = false, Guid? currentUserId = null, CancellationToken ct = default);
    Task<IReadOnlyList<RecentActivityDto>> GetRecentActivitiesAsync(int limit = 15, CancellationToken ct = default);
    Task<IReadOnlyList<EmployeePerformanceDto>> GetEmployeePerformanceAsync(CancellationToken ct = default);
}

