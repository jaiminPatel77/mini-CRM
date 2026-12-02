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
    private readonly IWhatsAppTokenProtector _tokenProtector;

    public WhatsAppAccountService(MiniCrmDbContext db, ITenantContext tenantContext, IWhatsAppTokenProtector tokenProtector)
    {
        _db = db;
        _tenantContext = tenantContext;
        _tokenProtector = tokenProtector;
    }

    public async Task<WhatsAppAccountDto> RegisterAccountAsync(RegisterWhatsAppAccountRequest request, CancellationToken ct = default)
    {
        var companyId = _tenantContext.CurrentCompanyId
            ?? throw new InvalidOperationException("Active company tenant is required to register a WhatsApp account.");

        var phoneNumberId = request.PhoneNumberId?.Trim();
        var wabaId = request.WabaId?.Trim();
        var displayName = request.DisplayName?.Trim();
        var displayPhoneNumber = request.DisplayPhoneNumber?.Trim();

        if (string.IsNullOrWhiteSpace(phoneNumberId) || phoneNumberId.Length > 50)
        {
            throw new InvalidOperationException("Phone Number ID is required (max 50 characters).");
        }

        if (string.IsNullOrWhiteSpace(wabaId) || wabaId.Length > 50)
        {
            throw new InvalidOperationException("WhatsApp Business Account (WABA) ID is required (max 50 characters).");
        }

        ValidateDisplayName(displayName);

        if (string.IsNullOrWhiteSpace(displayPhoneNumber) || displayPhoneNumber.Length > 50)
        {
            throw new InvalidOperationException("Display phone number is required (max 50 characters).");
        }

        // PhoneNumberId is globally unique: it is the key that routes inbound webhooks to a tenant.
        var existing = await _db.WhatsAppAccounts
            .IgnoreQueryFilters()
            .AnyAsync(w => w.PhoneNumberId == phoneNumberId, ct);

        if (existing)
        {
            throw new InvalidOperationException($"A WhatsApp account with PhoneNumberId '{phoneNumberId}' is already registered.");
        }

        var account = new WhatsAppAccount
        {
            WhatsAppAccountId = Guid.NewGuid(),
            CompanyId = companyId,
            PhoneNumberId = phoneNumberId,
            WabaId = wabaId,
            DisplayName = displayName!,
            DisplayPhoneNumber = displayPhoneNumber,
            Status = WhatsAppAccountStatus.Active,
            AccessTokenEncrypted = ProtectOrNull(request.AccessToken),
            CreatedAt = DateTime.UtcNow
        };

        _db.WhatsAppAccounts.Add(account);

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Lost a race with a concurrent registration of the same PhoneNumberId (unique index).
            throw new InvalidOperationException($"A WhatsApp account with PhoneNumberId '{phoneNumberId}' is already registered.");
        }

        return ToDto(account);
    }

    public async Task<IReadOnlyList<WhatsAppAccountDto>> GetAccountsByCompanyAsync(Guid companyId, CancellationToken ct = default)
    {
        var accounts = await _db.WhatsAppAccounts
            .AsNoTracking()
            .Where(w => w.CompanyId == companyId)
            .OrderBy(w => w.DisplayName)
            .ToListAsync(ct);

        return accounts.Select(ToDto).ToList();
    }

    public async Task<WhatsAppAccount?> GetAccountByPhoneNumberIdAsync(string phoneNumberId, CancellationToken ct = default)
    {
        return await _db.WhatsAppAccounts
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(w => w.PhoneNumberId == phoneNumberId, ct);
    }

    public async Task<WhatsAppAccountDto?> UpdateAccountAsync(Guid accountId, UpdateWhatsAppAccountRequest request, CancellationToken ct = default)
    {
        var companyId = _tenantContext.CurrentCompanyId
            ?? throw new InvalidOperationException("Active company tenant is required to update a WhatsApp account.");

        var account = await _db.WhatsAppAccounts
            .FirstOrDefaultAsync(w => w.WhatsAppAccountId == accountId && w.CompanyId == companyId, ct);

        if (account == null)
        {
            return null;
        }

        if (request.DisplayName != null)
        {
            var displayName = request.DisplayName.Trim();
            ValidateDisplayName(displayName);
            account.DisplayName = displayName;
        }

        if (request.AccessToken != null)
        {
            // Empty string clears the token (disables outbound replies for this number).
            account.AccessTokenEncrypted = ProtectOrNull(request.AccessToken);
        }

        if (request.Status.HasValue)
        {
            if (!Enum.IsDefined(request.Status.Value))
            {
                throw new InvalidOperationException("Unknown WhatsApp account status.");
            }
            account.Status = request.Status.Value;
        }

        await _db.SaveChangesAsync(ct);
        return ToDto(account);
    }

    private string? ProtectOrNull(string? accessToken)
    {
        var token = accessToken?.Trim();
        if (string.IsNullOrEmpty(token))
        {
            return null;
        }

        if (token.Length > 600)
        {
            throw new InvalidOperationException("Access token is too long.");
        }

        return _tokenProtector.Protect(token);
    }

    private static void ValidateDisplayName(string? displayName)
    {
        if (string.IsNullOrWhiteSpace(displayName) || displayName.Length > 100)
        {
            throw new InvalidOperationException("Display name is required (max 100 characters).");
        }
    }

    private static WhatsAppAccountDto ToDto(WhatsAppAccount a) => new(
        a.WhatsAppAccountId,
        a.CompanyId,
        a.PhoneNumberId,
        a.WabaId,
        a.DisplayName,
        a.DisplayPhoneNumber,
        a.Status,
        a.CreatedAt,
        HasAccessToken: !string.IsNullOrEmpty(a.AccessTokenEncrypted));
}
