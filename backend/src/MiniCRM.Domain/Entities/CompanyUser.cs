using MiniCRM.Domain.Common;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Domain.Entities;

public class CompanyUser : BaseEntity, ITenantEntity
{
    public Guid CompanyUserId { get; set; } = Guid.NewGuid();

    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }

    public Guid UserId { get; set; }
    public User? User { get; set; }

    public CompanyRole Role { get; set; } = CompanyRole.Employee;
    public bool IsActive { get; set; } = true;
    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
}

