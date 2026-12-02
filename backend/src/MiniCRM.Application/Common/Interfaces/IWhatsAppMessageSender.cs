using MiniCRM.Application.WhatsApp.Models;

namespace MiniCRM.Application.Common.Interfaces;

/// <summary>Outbound transport to the Meta WhatsApp Cloud API (Graph API).</summary>
public interface IWhatsAppMessageSender
{
    Task<WhatsAppSendResult> SendTextAsync(
        string phoneNumberId,
        string accessToken,
        string toWaId,
        string body,
        CancellationToken ct = default);
}

/// <summary>Encrypts WhatsApp access tokens at rest.</summary>
public interface IWhatsAppTokenProtector
{
    string Protect(string plaintext);

    /// <summary>Returns the plaintext token, the value itself for legacy unencrypted rows, or null if it cannot be decrypted.</summary>
    string? Unprotect(string? stored);

    bool IsProtected(string? stored);
}
