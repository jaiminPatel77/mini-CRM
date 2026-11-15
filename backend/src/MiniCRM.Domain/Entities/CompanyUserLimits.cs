using MiniCRM.Domain.Common;

namespace MiniCRM.Domain.Entities;

public class CompanyUserLimits : BaseEntity
{
    public Guid LimitId { get; set; } = Guid.NewGuid();

    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }

    /// <summary>
    /// Maximum allowed active Company Admins. Null indicates unlimited. Minimum value is 1.
    /// </summary>
    public int? MaxAdmins { get; set; } = 2;

    /// <summary>
    /// Maximum allowed active Employees. Null indicates unlimited. Minimum value is 0.
    /// </summary>
    public int? MaxEmployees { get; set; } = 10;
}

