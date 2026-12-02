using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.WhatsApp.Models;

namespace MiniCRM.Api.Endpoints;

public static class WhatsAppEndpoints
{
    public static IEndpointRouteBuilder MapWhatsAppEndpoints(this IEndpointRouteBuilder app)
    {
        // Public Webhook Endpoints (Called directly by Meta Cloud API)
        var webhookGroup = app.MapGroup("/api/v1/webhooks/whatsapp")
            .AllowAnonymous()
            .WithTags("WhatsApp Webhooks");

        // GET /api/v1/webhooks/whatsapp (Hub verification challenge)
        webhookGroup.MapGet("/", (
            [FromQuery(Name = "hub.mode")] string? mode,
            [FromQuery(Name = "hub.challenge")] string? challenge,
            [FromQuery(Name = "hub.verify_token")] string? verifyToken,
            IWhatsAppWebhookService webhookService) =>
        {
            if (webhookService.VerifyHubChallenge(mode, verifyToken, out var error))
            {
                return Results.Content(challenge ?? string.Empty, "text/plain", Encoding.UTF8);
            }

            return Results.Json(new { error = error ?? "Verification failed." }, statusCode: StatusCodes.Status403Forbidden);
        });

        // POST /api/v1/webhooks/whatsapp (Intake webhook payloads)
        webhookGroup.MapPost("/", async (
            HttpContext context,
            IWhatsAppWebhookService webhookService,
            CancellationToken ct) =>
        {
            // Read raw body bytes for HMAC-SHA256 signature verification
            context.Request.EnableBuffering();
            using var ms = new MemoryStream();
            await context.Request.Body.CopyToAsync(ms, ct);
            var bodyBytes = ms.ToArray();

            var signatureHeader = context.Request.Headers["X-Hub-Signature-256"].FirstOrDefault();

            if (!webhookService.VerifySignature(bodyBytes, signatureHeader))
            {
                return Results.Json(new { error = "Invalid X-Hub-Signature-256 signature." }, statusCode: StatusCodes.Status401Unauthorized);
            }

            var payloadJson = Encoding.UTF8.GetString(bodyBytes);
            var inboxId = await webhookService.EnqueueWebhookAsync(payloadJson, signatureHeader, ct);

            // Acknowledge Meta immediately with HTTP 200
            return Results.Ok(new { status = "received", inboxId });
        });

        // Protected Account Management Endpoints
        var accountsGroup = app.MapGroup("/api/v1/whatsapp/accounts")
            .WithTags("WhatsApp Accounts");

        // POST /api/v1/whatsapp/accounts (Company Admin only)
        accountsGroup.MapPost("/", async (
            RegisterWhatsAppAccountRequest request,
            IWhatsAppAccountService accountService,
            CancellationToken ct) =>
        {
            try
            {
                var account = await accountService.RegisterAccountAsync(request, ct);
                return Results.Created($"/api/v1/whatsapp/accounts/{account.WhatsAppAccountId}", account);
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        })
        .RequireAuthorization("RequireCompanyAdmin");

        // PATCH /api/v1/whatsapp/accounts/{id} (Company Admin only): rename, rotate/clear token, activate/suspend
        accountsGroup.MapPatch("/{id:guid}", async (
            Guid id,
            UpdateWhatsAppAccountRequest request,
            IWhatsAppAccountService accountService,
            CancellationToken ct) =>
        {
            try
            {
                var updated = await accountService.UpdateAccountAsync(id, request, ct);
                return updated != null ? Results.Ok(updated) : Results.NotFound();
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        })
        .RequireAuthorization("RequireCompanyAdmin");

        // GET /api/v1/whatsapp/accounts (Company Members)
        accountsGroup.MapGet("/", async (
            ITenantContext tenantContext,
            IWhatsAppAccountService accountService,
            CancellationToken ct) =>
        {
            if (!tenantContext.HasTenant || !tenantContext.CurrentCompanyId.HasValue)
            {
                return Results.BadRequest(new { message = "Company context is missing." });
            }

            var accounts = await accountService.GetAccountsByCompanyAsync(tenantContext.CurrentCompanyId.Value, ct);
            return Results.Ok(accounts);
        })
        .RequireAuthorization("RequireCompanyMember");

        return app;
    }
}

