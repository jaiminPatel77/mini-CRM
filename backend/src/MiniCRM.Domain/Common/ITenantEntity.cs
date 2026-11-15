namespace MiniCRM.Domain.Common;

/// <summary>
/// Marker interface for all entities scoped to a specific company tenant.
/// Automatically enforced by EF Core global query filters and write interceptors.
/// </summary>
public interface ITenantEntity
{
    Guid CompanyId { get; set; }
}

