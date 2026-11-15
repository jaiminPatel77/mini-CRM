using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.Infrastructure.Services;

public class WhatsAppAccountService : IWhatsAppAccountService
{
    private readonly MiniCrmDbContext _db;
    private readonly ITenantContext _tenantContext;

    public WhatsAppAccountService(MiniCrmDbContext db, ITenantContext tenantContext)
    {
        _db = db;
        _tenantContext = tenantContext;
    }

    public async Task<WhatsAppAccountDto> RegisterAccountAsync(RegisterWhatsAppAccountRequest request, CancellationToken ct = default)
    {
        var companyId = _tenantContext.CurrentCompanyId
            ?? throw new InvalidOperationException("Active company tenant is required to register a WhatsApp account.");

        var existing = await _db.WhatsAppAccounts
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(w => w.PhoneNumberId == request.PhoneNumberId, ct);

        if (existing != null)
        {
            throw new InvalidOperationException($"A WhatsApp account with PhoneNumberId '{request.PhoneNumberId}' is already registered.");
        }

        var account = new WhatsAppAccount
        {
            WhatsAppAccountId = Guid.NewGuid(),
            CompanyId = companyId,
            PhoneNumberId = request.PhoneNumberId.Trim(),
            WabaId = request.WabaId.Trim(),
            DisplayName = request.DisplayName.Trim(),
            DisplayPhoneNumber = request.DisplayPhoneNumber.Trim(),
            Status = WhatsAppAccountStatus.Active,
            AccessTokenEncrypted = request.AccessToken,
            CreatedAt = DateTime.UtcNow
        };

        _db.WhatsAppAccounts.Add(account);
        await _db.SaveChangesAsync(ct);

        return new WhatsAppAccountDto(
            account.WhatsAppAccountId,
            account.CompanyId,
            account.PhoneNumberId,
            account.WabaId,
            account.DisplayName,
            account.DisplayPhoneNumber,
            account.Status,
            account.CreatedAt
        );
    }

    public async Task<IReadOnlyList<WhatsAppAccountDto>> GetAccountsByCompanyAsync(Guid companyId, CancellationToken ct = default)
    {
        var accounts = await _db.WhatsAppAccounts
            .AsNoTracking()
            .Where(w => w.CompanyId == companyId)
            .OrderBy(w => w.DisplayName)
            .ToListAsync(ct);

        return accounts.Select(a => new WhatsAppAccountDto(
            a.WhatsAppAccountId,
            a.CompanyId,
            a.PhoneNumberId,
            a.WabaId,
            a.DisplayName,
            a.DisplayPhoneNumber,
            a.Status,
            a.CreatedAt
        )).ToList();
    }

    public async Task<WhatsAppAccount?> GetAccountByPhoneNumberIdAsync(string phoneNumberId, CancellationToken ct = default)
    {
        return await _db.WhatsAppAccounts
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(w => w.PhoneNumberId == phoneNumberId, ct);
    }
}

