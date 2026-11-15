using MiniCRM.Application.Kanban.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Common.Interfaces;

public interface IKanbanService
{
    Task<KanbanSummaryDto> GetSummaryAsync(KanbanFilterParams filter, CancellationToken ct = default);
    Task<PaginatedResult<KanbanCardDto>> GetCardsByStatusAsync(LeadStatus status, KanbanFilterParams filter, CancellationToken ct = default);
}

