namespace MiniCRM.Application.Common.Interfaces;

public interface IWhatsAppWebhookService
{
    bool VerifyHubChallenge(string? mode, string? verifyToken, out string? error);
    bool VerifySignature(byte[] bodyBytes, string? signatureHeader);
    Task<Guid> EnqueueWebhookAsync(string payloadJson, string? signatureHeader, CancellationToken ct = default);
}

