using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Application.Common.Interfaces;

public interface IWhatsAppAccountService
{
    Task<WhatsAppAccountDto> RegisterAccountAsync(RegisterWhatsAppAccountRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<WhatsAppAccountDto>> GetAccountsByCompanyAsync(Guid companyId, CancellationToken ct = default);
    Task<WhatsAppAccount?> GetAccountByPhoneNumberIdAsync(string phoneNumberId, CancellationToken ct = default);
    Task<WhatsAppAccountDto?> UpdateAccountAsync(Guid accountId, UpdateWhatsAppAccountRequest request, CancellationToken ct = default);
}

