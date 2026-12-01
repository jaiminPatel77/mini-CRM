using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Infrastructure.Services;

public class TenantContext : ITenantContext
{
    private Guid? _currentCompanyId;
    private Guid? _restrictedToUserId;

    public Guid? CurrentCompanyId => _currentCompanyId;
    public bool HasTenant => _currentCompanyId.HasValue && _currentCompanyId.Value != Guid.Empty;
    public Guid? RestrictedToUserId => _restrictedToUserId;

    public void SetTenant(Guid companyId)
    {
        if (companyId == Guid.Empty)
        {
            throw new ArgumentException("CompanyId cannot be Guid.Empty.", nameof(companyId));
        }

        _currentCompanyId = companyId;
    }

    public void RestrictToAssignedUser(Guid userId)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("UserId cannot be Guid.Empty.", nameof(userId));
        }

        _restrictedToUserId = userId;
    }

    public void ClearTenant()
    {
        _currentCompanyId = null;
        _restrictedToUserId = null;
    }
}
