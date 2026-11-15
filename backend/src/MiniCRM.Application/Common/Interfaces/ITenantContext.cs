namespace MiniCRM.Application.Common.Interfaces;

public interface ITenantContext
{
    Guid? CurrentCompanyId { get; }
    bool HasTenant => CurrentCompanyId.HasValue && CurrentCompanyId.Value != Guid.Empty;

    void SetTenant(Guid companyId);
    void ClearTenant();
}

