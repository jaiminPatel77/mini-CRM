using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Dashboard.Models;

public record DashboardSummaryDto(
    int TotalLeads,
    int NewCount,
    int InterestedCount,
    int ContactedCount,
    int FollowUpCount,
    int ConvertedCount,
    int NotInterestedCount,
    double ConversionRate,
    int TotalMessages,
    int UnassignedLeadsCount,
    int LeadsCreatedToday,
    int LeadsCreatedThisWeek
);

public record RecentLeadDto(
    Guid LeadId,
    string CustomerName,
    string? PhoneNumber,
    LeadStatus Status,
    LeadSource Source,
    string? AssignedToUserName,
    string? LastMessage,
    DateTime CreatedAt,
    DateTime? LastMessageAt
);

public record RecentActivityDto(
    Guid ActivityId,
    Guid LeadId,
    string LeadCustomerName,
    ActivityActionType ActionType,
    string? ActorUserName,
    string? OldValue,
    string? NewValue,
    DateTime CreatedAt
);

public record EmployeePerformanceDto(
    Guid UserId,
    string FullName,
    string Email,
    string Role,
    int LeadsCount,
    int ConvertedCount,
    double ConversionRate
);

