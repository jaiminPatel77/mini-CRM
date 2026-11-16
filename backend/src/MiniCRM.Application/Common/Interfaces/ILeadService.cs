using MiniCRM.Application.Leads.Models;

namespace MiniCRM.Application.Common.Interfaces;

public interface ILeadService
{
    Task<PaginatedResult<LeadDto>> GetLeadsAsync(LeadFilterParams filterParams, CancellationToken ct = default);
    Task<LeadDto?> GetLeadByIdAsync(Guid leadId, CancellationToken ct = default);
    Task<LeadDto> CreateLeadAsync(CreateLeadRequest request, Guid? currentUserId, CancellationToken ct = default);
    Task<LeadDto> UpdateLeadAsync(Guid leadId, UpdateLeadRequest request, Guid? currentUserId, CancellationToken ct = default);
    Task<LeadDto> UpdateLeadAssigneeAsync(Guid leadId, UpdateLeadAssigneeRequest request, Guid? currentUserId, CancellationToken ct = default);
    Task<LeadDto> UpdateLeadStatusAsync(Guid leadId, UpdateLeadStatusRequest request, Guid? currentUserId, CancellationToken ct = default);
}

