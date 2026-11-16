using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Leads.Models;

public record LeadDto(
    Guid Id,
    Guid CompanyId,
    string CustomerName,
    string? PhoneNumber,
    string? WhatsAppUserId,
    LeadStatus Status,
    LeadSource Source,
    Guid? AssignedToUserId,
    string? AssignedToUserName,
    string? FirstMessage,
    string? LastMessage,
    DateTime? LastMessageAt,
    int Version,
    DateTime CreatedAt,
    DateTime? UpdatedAt
);

public record CreateLeadRequest(
    string CustomerName,
    string? PhoneNumber,
    LeadSource Source = LeadSource.Manual,
    Guid? AssignedToUserId = null,
    string? FirstMessage = null
);

public record UpdateLeadRequest(
    string CustomerName,
    string? PhoneNumber,
    Guid? AssignedToUserId,
    int ExpectedVersion
);

public record UpdateLeadAssigneeRequest(
    Guid? AssignedToUserId,
    int ExpectedVersion
);

public record UpdateLeadStatusRequest(
    LeadStatus TargetStatus,
    int ExpectedVersion,
    string? Source = "List"
);

public class LeadFilterParams
{
    public string? Search { get; set; }
    public LeadStatus? Status { get; set; }
    public Guid? AssignedToUserId { get; set; }
    public DateTime? DateFrom { get; set; }
    public DateTime? DateTo { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? SortBy { get; set; }
    public bool SortDescending { get; set; } = true;
}

public record PaginatedResult<T>(
    IReadOnlyList<T> Items,
    int TotalCount,
    int PageNumber,
    int PageSize,
    int TotalPages
)
{
    public bool HasPreviousPage => PageNumber > 1;
    public bool HasNextPage => PageNumber < TotalPages;
}

