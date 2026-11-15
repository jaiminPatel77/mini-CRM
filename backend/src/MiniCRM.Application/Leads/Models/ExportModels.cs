namespace MiniCRM.Application.Leads.Models;

public enum ExportScope
{
    All = 1,
    Filtered = 2,
    Selected = 3
}

public record ExportLeadsRequest(
    ExportScope Scope,
    List<Guid>? SelectedLeadIds = null,
    LeadFilterParams? Filter = null
);

