namespace MiniCRM.Application.Common.Interfaces;

public interface ITenantContext
{
    Guid? CurrentCompanyId { get; }
    bool HasTenant => CurrentCompanyId.HasValue && CurrentCompanyId.Value != Guid.Empty;

    /// <summary>
    /// When set, the current principal is an Employee and may only see/modify leads
    /// (and their comments, activities and messages) assigned to this user id.
    /// Null for Company Admins, background workers and Platform Owners.
    /// </summary>
    Guid? RestrictedToUserId => null;

    void SetTenant(Guid companyId);
    void ClearTenant();

    /// <summary>
    /// Restricts lead visibility to leads assigned to <paramref name="userId"/>.
    /// </summary>
    void RestrictToAssignedUser(Guid userId) =>
        throw new NotSupportedException("This tenant context does not support assignment-scoped access.");
}
