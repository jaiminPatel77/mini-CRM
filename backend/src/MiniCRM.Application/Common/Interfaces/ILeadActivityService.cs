using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Application.Common.Interfaces;

public interface ILeadActivityService
{
    Task<IReadOnlyList<LeadActivityDto>> GetActivitiesByLeadIdAsync(Guid leadId, int limit = 50, CancellationToken ct = default);
    Task LogActivityAsync(Guid leadId, ActivityActionType actionType, string? oldValue, string? newValue, Guid? actorUserId, string? metadataJson = null, CancellationToken ct = default);
}

public interface IMessageService
{
    Task<IReadOnlyList<MessageDto>> GetMessagesByLeadIdAsync(Guid leadId, int limit = 50, CancellationToken ct = default);
}

