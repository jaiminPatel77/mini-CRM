using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.WhatsApp.Models;

namespace MiniCRM.Infrastructure.Services;

/// <summary>
/// Sends text messages through the Meta WhatsApp Cloud API:
/// <c>POST {WhatsApp:ApiBaseUrl}/{WhatsApp:ApiVersion}/{phone-number-id}/messages</c>.
/// Registered as a typed HttpClient; tests substitute the HttpMessageHandler (no real Meta calls).
/// The access token is never logged.
/// </summary>
public sealed class WhatsAppCloudApiSender : IWhatsAppMessageSender
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;
    private readonly ILogger<WhatsAppCloudApiSender> _logger;

    public WhatsAppCloudApiSender(HttpClient httpClient, IConfiguration configuration, ILogger<WhatsAppCloudApiSender> logger)
    {
        _httpClient = httpClient;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<WhatsAppSendResult> SendTextAsync(
        string phoneNumberId,
        string accessToken,
        string toWaId,
        string body,
        CancellationToken ct = default)
    {
        var baseUrl = (_configuration["WhatsApp:ApiBaseUrl"] ?? "https://graph.facebook.com").TrimEnd('/');
        var apiVersion = (_configuration["WhatsApp:ApiVersion"] ?? "v22.0").Trim('/');
        var url = $"{baseUrl}/{apiVersion}/{Uri.EscapeDataString(phoneNumberId)}/messages";

        using var request = new HttpRequestMessage(HttpMethod.Post, url)
        {
            Content = JsonContent.Create(new
            {
                messaging_product = "whatsapp",
                recipient_type = "individual",
                to = toWaId,
                type = "text",
                text = new { preview_url = false, body }
            })
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        try
        {
            using var response = await _httpClient.SendAsync(request, ct);
            var json = await response.Content.ReadAsStringAsync(ct);

            if (response.IsSuccessStatusCode)
            {
                return new WhatsAppSendResult(true, ExtractMessageId(json), null, (int)response.StatusCode);
            }

            var error = ExtractGraphError(json) ?? $"WhatsApp Cloud API returned HTTP {(int)response.StatusCode}.";
            _logger.LogWarning("WhatsApp send via PhoneNumberId {PhoneNumberId} failed: HTTP {Status} {Error}",
                phoneNumberId, (int)response.StatusCode, error);
            return new WhatsAppSendResult(false, null, error, (int)response.StatusCode);
        }
        catch (Exception ex) when (ex is HttpRequestException || (ex is TaskCanceledException && !ct.IsCancellationRequested))
        {
            _logger.LogWarning(ex, "WhatsApp send via PhoneNumberId {PhoneNumberId} failed: transport error", phoneNumberId);
            return new WhatsAppSendResult(false, null, "Could not reach the WhatsApp Cloud API. Please try again.");
        }
    }

    private static string? ExtractMessageId(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("messages", out var messages) &&
                messages.ValueKind == JsonValueKind.Array && messages.GetArrayLength() > 0 &&
                messages[0].TryGetProperty("id", out var idProp))
            {
                return idProp.GetString();
            }
        }
        catch (JsonException)
        {
        }

        return null;
    }

    private static string? ExtractGraphError(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("error", out var error))
            {
                var message = error.TryGetProperty("message", out var m) ? m.GetString() : null;
                int? code = error.TryGetProperty("code", out var c) && c.ValueKind == JsonValueKind.Number ? c.GetInt32() : null;

                // 131047 = re-engagement required: last customer message is older than 24 hours.
                if (code == 131047)
                {
                    return "The 24-hour customer service window has closed. WhatsApp only allows approved template messages until the customer writes again.";
                }

                return code.HasValue ? $"{message} (Meta error {code})" : message;
            }
        }
        catch (JsonException)
        {
        }

        return null;
    }
}
