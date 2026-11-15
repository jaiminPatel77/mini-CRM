using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Infrastructure.Services;

public class TenantContext : ITenantContext
{
    private Guid? _currentCompanyId;

    public Guid? CurrentCompanyId => _currentCompanyId;
    public bool HasTenant => _currentCompanyId.HasValue && _currentCompanyId.Value != Guid.Empty;

    public void SetTenant(Guid companyId)
    {
        if (companyId == Guid.Empty)
        {
            throw new ArgumentException("CompanyId cannot be Guid.Empty.", nameof(companyId));
        }

        _currentCompanyId = companyId;
    }

    public void ClearTenant()
    {
        _currentCompanyId = null;
    }
}

