using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;
using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Infrastructure.Services;

/// <summary>
/// AES-256-GCM encryption for WhatsApp access tokens stored in <c>WhatsAppAccounts.AccessTokenEncrypted</c>.
/// Key source (in order): <c>WhatsApp:TokenEncryptionKey</c>, otherwise HKDF-derived from the JWT signing key
/// with a dedicated context label (the JWT key itself is never used directly for encryption).
/// Stored format: <c>enc:v1:</c> + base64(nonce[12] | ciphertext | tag[16]). Rows without the prefix are legacy plaintext.
/// </summary>
public sealed class WhatsAppTokenProtector : IWhatsAppTokenProtector
{
    private const string Prefix = "enc:v1:";
    private const int NonceSize = 12;
    private const int TagSize = 16;
    private readonly byte[] _key;

    public WhatsAppTokenProtector(IConfiguration configuration)
    {
        var dedicated = configuration["WhatsApp:TokenEncryptionKey"];
        if (!string.IsNullOrWhiteSpace(dedicated))
        {
            _key = SHA256.HashData(Encoding.UTF8.GetBytes(dedicated));
            return;
        }

        var jwtKey = configuration["Jwt:SigningKey"] ?? configuration["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(jwtKey))
        {
            throw new InvalidOperationException(
                "No key available to encrypt WhatsApp access tokens. Configure 'WhatsApp:TokenEncryptionKey'.");
        }

        _key = HKDF.DeriveKey(
            HashAlgorithmName.SHA256,
            Encoding.UTF8.GetBytes(jwtKey),
            outputLength: 32,
            salt: Encoding.UTF8.GetBytes("MiniCRM.WhatsApp"),
            info: Encoding.UTF8.GetBytes("MiniCRM.WhatsApp.AccessToken.v1"));
    }

    public bool IsProtected(string? stored) =>
        stored != null && stored.StartsWith(Prefix, StringComparison.Ordinal);

    public string Protect(string plaintext)
    {
        ArgumentException.ThrowIfNullOrEmpty(plaintext);

        var nonce = RandomNumberGenerator.GetBytes(NonceSize);
        var plainBytes = Encoding.UTF8.GetBytes(plaintext);
        var cipher = new byte[plainBytes.Length];
        var tag = new byte[TagSize];

        using (var aes = new AesGcm(_key, TagSize))
        {
            aes.Encrypt(nonce, plainBytes, cipher, tag);
        }

        var payload = new byte[NonceSize + cipher.Length + TagSize];
        Buffer.BlockCopy(nonce, 0, payload, 0, NonceSize);
        Buffer.BlockCopy(cipher, 0, payload, NonceSize, cipher.Length);
        Buffer.BlockCopy(tag, 0, payload, NonceSize + cipher.Length, TagSize);
        return Prefix + Convert.ToBase64String(payload);
    }

    public string? Unprotect(string? stored)
    {
        if (string.IsNullOrWhiteSpace(stored))
        {
            return null;
        }

        if (!IsProtected(stored))
        {
            return stored; // legacy plaintext row (pre-encryption); re-protected on next write
        }

        try
        {
            var payload = Convert.FromBase64String(stored[Prefix.Length..]);
            if (payload.Length < NonceSize + TagSize)
            {
                return null;
            }

            var cipherLength = payload.Length - NonceSize - TagSize;
            var plain = new byte[cipherLength];
            using var aes = new AesGcm(_key, TagSize);
            aes.Decrypt(
                payload.AsSpan(0, NonceSize),
                payload.AsSpan(NonceSize, cipherLength),
                payload.AsSpan(NonceSize + cipherLength, TagSize),
                plain);
            return Encoding.UTF8.GetString(plain);
        }
        catch (Exception ex) when (ex is FormatException or CryptographicException)
        {
            return null; // key changed or value tampered: the admin must re-enter the token
        }
    }
}
