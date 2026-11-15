using MiniCRM.Domain.Common;
using MiniCRM.Domain.Enums;

namespace MiniCRM.Domain.Entities;

public class WhatsAppAccount : BaseEntity, ITenantEntity
{
    public Guid WhatsAppAccountId { get; set; } = Guid.NewGuid();
    public Guid CompanyId { get; set; }
    public string PhoneNumberId { get; set; } = string.Empty;
    public string WabaId { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string DisplayPhoneNumber { get; set; } = string.Empty;
    public WhatsAppAccountStatus Status { get; set; } = WhatsAppAccountStatus.Active;
    public string? AccessTokenEncrypted { get; set; }

    // Navigations
    public Company Company { get; set; } = null!;
}

