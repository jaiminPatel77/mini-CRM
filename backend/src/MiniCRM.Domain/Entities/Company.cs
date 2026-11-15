using MiniCRM.Domain.Common;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Domain.Entities;

public class Company : BaseEntity
{
    public Guid CompanyId { get; set; } = Guid.NewGuid();
    public string CompanyName { get; set; } = string.Empty;
    public string CompanyCode { get; set; } = string.Empty;
    public CompanyStatus Status { get; set; } = CompanyStatus.Active;

    public ICollection<CompanyUser> CompanyUsers { get; set; } = new List<CompanyUser>();
    public ICollection<WhatsAppAccount> WhatsAppAccounts { get; set; } = new List<WhatsAppAccount>();
}

