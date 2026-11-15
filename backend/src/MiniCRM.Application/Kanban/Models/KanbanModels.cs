using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Kanban.Models;

public record StatusCountDto(
    LeadStatus Status,
    int Count
);

public record KanbanSummaryDto(
    IReadOnlyList<StatusCountDto> StatusCounts,
    int TotalCount
);

public record KanbanCardDto(
    Guid Id,
    string CustomerName,
    string? PhoneNumber,
    LeadStatus Status,
    LeadSource Source,
    Guid? AssignedToUserId,
    string? AssignedToUserName,
    string? LastMessage,
    DateTime? LastMessageAt,
    int CommentCount,
    int Version,
    DateTime CreatedAt
);

public class KanbanFilterParams
{
    public string? Search { get; set; }
    public Guid? AssignedToUserId { get; set; }
    public DateTime? DateFrom { get; set; }
    public DateTime? DateTo { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

