using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Employees.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using Xunit;

namespace MiniCRM.IntegrationTests;

/// <summary>
/// Outbound WhatsApp replies, encrypted token storage, account suspend/activate routing, the company-wide
/// notes feed and the Platform companies admin e-mail. The Meta Graph API is replaced by an in-memory fake.
/// </summary>
public class WhatsAppOutboundAndAccountIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;
    private readonly FakeWhatsAppSender _sender = new();
    private readonly JsonSerializerOptions _json = CustomWebApplicationFactory.JsonOptions;

    public WhatsAppOutboundAndAccountIntegrationTests(CustomWebApplicationFactory factory)
    {
        factory.EnsureDatabaseInitialized();
        _factory = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<IWhatsAppMessageSender>();
            services.AddSingleton<IWhatsAppMessageSender>(_sender);
        }));
        _client = _factory.CreateClient();
    }

    private sealed class FakeWhatsAppSender : IWhatsAppMessageSender
    {
        public ConcurrentQueue<(string PhoneNumberId, string Token, string To, string Body)> Sent { get; } = new();
        public WhatsAppSendResult? NextFailure { get; set; }

        public Task<WhatsAppSendResult> SendTextAsync(string phoneNumberId, string accessToken, string toWaId, string body, CancellationToken ct = default)
        {
            if (NextFailure != null)
            {
                var failure = NextFailure;
                NextFailure = null;
                return Task.FromResult(failure);
            }

            Sent.Enqueue((phoneNumberId, accessToken, toWaId, body));
            return Task.FromResult(new WhatsAppSendResult(true, "wamid.OUT_" + Guid.NewGuid().ToString("N")[..10], null, 200));
        }
    }

    private async Task<string> LoginAsync(string email, string password)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", new { email, password });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<JsonElement>(_json)).GetProperty("accessToken").GetString()!;
    }

    private Task<HttpResponseMessage> SendAsync(HttpMethod method, string url, string? token, object? body = null)
    {
        var request = new HttpRequestMessage(method, url);
        if (token != null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (body != null) request.Content = JsonContent.Create(body);
        return _client.SendAsync(request);
    }

    private async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, $"{(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        return (await response.Content.ReadFromJsonAsync<T>(_json))!;
    }

    private async Task<(string AdminToken, string EmpToken, Guid EmpId, string AdminEmail)> ProvisionAsync()
    {
        var po = await LoginAsync("platform.owner@minicrm.local", "Platform@Admin123!");
        var code = "WO" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
        var adminEmail = $"admin_{code.ToLower()}@wa.local";
        await ReadAsync<CompanyDto>(await SendAsync(HttpMethod.Post, "/api/v1/platform/companies", po,
            new CreateCompanyRequest("WA Out " + code, code, "Wa Admin", adminEmail, "Copper-Lantern-4821")));
        var admin = await LoginAsync(adminEmail, "Copper-Lantern-4821");
        var emp = await ReadAsync<EmployeeDto>(await SendAsync(HttpMethod.Post, "/api/v1/company/employees", admin,
            new CreateEmployeeRequest("Wa Emp", $"emp_{code.ToLower()}@wa.local", "Velvet-Harbor-7390", CompanyRole.Employee)));
        var empToken = await LoginAsync($"emp_{code.ToLower()}@wa.local", "Velvet-Harbor-7390");
        return (admin, empToken, emp.UserId, adminEmail);
    }

    [Fact]
    public async Task OutboundReply_IsSentViaCloudApi_PersistedAsOutbound_AndTokenEncryptedAtRest()
    {
        var ctx = await ProvisionAsync();
        var phoneNumberId = "9" + Random.Shared.NextInt64(100_000_000_000, 999_999_999_999);
        const string accessToken = "EAAG-test-token-not-real-123";

        // No connected account yet -> clean 400 (not 500)
        var lead = await ReadAsync<LeadDto>(await SendAsync(HttpMethod.Post, "/api/v1/leads", ctx.AdminToken,
            new CreateLeadRequest("Reply Target", $"+91 98{Random.Shared.Next(10_000_000, 99_999_999)}", LeadSource.Manual, ctx.EmpId)));
        var noAccount = await SendAsync(HttpMethod.Post, $"/api/v1/leads/{lead.Id}/messages", ctx.AdminToken, new SendWhatsAppMessageRequest("hello"));
        Assert.Equal(HttpStatusCode.BadRequest, noAccount.StatusCode);

        var account = await ReadAsync<WhatsAppAccountDto>(await SendAsync(HttpMethod.Post, "/api/v1/whatsapp/accounts", ctx.AdminToken,
            new RegisterWhatsAppAccountRequest(phoneNumberId, "waba_out", "Sales Line", "+1 555 0100", accessToken)));
        Assert.True(account.HasAccessToken);

        // Token is stored encrypted (never plaintext) and is never returned by the API
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();
            var stored = await db.WhatsAppAccounts.IgnoreQueryFilters().SingleAsync(a => a.PhoneNumberId == phoneNumberId);
            Assert.StartsWith("enc:v1:", stored.AccessTokenEncrypted);
            Assert.DoesNotContain(accessToken, stored.AccessTokenEncrypted);
        }
        var listJson = await (await SendAsync(HttpMethod.Get, "/api/v1/whatsapp/accounts", ctx.AdminToken)).Content.ReadAsStringAsync();
        Assert.DoesNotContain(accessToken, listJson);

        // Assigned employee replies: Cloud API called with decrypted token + digits-only recipient
        var sent = await SendAsync(HttpMethod.Post, $"/api/v1/leads/{lead.Id}/messages", ctx.EmpToken, new SendWhatsAppMessageRequest("  Thanks for reaching out!  "));
        Assert.Equal(HttpStatusCode.Created, sent.StatusCode);
        var dto = (await sent.Content.ReadFromJsonAsync<MessageDto>(_json))!;
        Assert.Equal(MessageDirection.Outbound, dto.Direction);
        Assert.Equal("Thanks for reaching out!", dto.MessageContent);

        var call = Assert.Single(_sender.Sent, s => s.PhoneNumberId == phoneNumberId);
        Assert.Equal(accessToken, call.Token);
        Assert.Matches("^[0-9]+$", call.To);
        Assert.Equal(lead.PhoneNumber!.Count(char.IsAsciiDigit), call.To.Length);

        // Persisted: conversation, lead last message, activity
        var messages = await ReadAsync<List<MessageDto>>(await SendAsync(HttpMethod.Get, $"/api/v1/leads/{lead.Id}/messages", ctx.AdminToken));
        Assert.Contains(messages, m => m.MessageId == dto.MessageId && m.Direction == MessageDirection.Outbound);
        var reloaded = await ReadAsync<LeadDto>(await SendAsync(HttpMethod.Get, $"/api/v1/leads/{lead.Id}", ctx.AdminToken));
        Assert.Equal("Thanks for reaching out!", reloaded.LastMessage);
        var activities = await ReadAsync<List<LeadActivityDto>>(await SendAsync(HttpMethod.Get, $"/api/v1/leads/{lead.Id}/activities", ctx.AdminToken));
        Assert.Contains(activities, a => a.ActionType == ActivityActionType.WhatsAppMessageSent);

        // Meta rejects (e.g. 24h window closed) -> 502 with the reason, nothing persisted
        _sender.NextFailure = new WhatsAppSendResult(false, null, "The 24-hour customer service window has closed.", 400);
        var rejected = await SendAsync(HttpMethod.Post, $"/api/v1/leads/{lead.Id}/messages", ctx.AdminToken, new SendWhatsAppMessageRequest("late reply"));
        Assert.Equal(HttpStatusCode.BadGateway, rejected.StatusCode);
        Assert.Contains("24-hour", await rejected.Content.ReadAsStringAsync());
        var after = await ReadAsync<List<MessageDto>>(await SendAsync(HttpMethod.Get, $"/api/v1/leads/{lead.Id}/messages", ctx.AdminToken));
        Assert.Equal(messages.Count, after.Count);

        // Validation
        Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync(HttpMethod.Post, $"/api/v1/leads/{lead.Id}/messages", ctx.AdminToken, new SendWhatsAppMessageRequest("   "))).StatusCode);

        // An employee cannot reply on a lead that is not assigned to them
        var other = await ReadAsync<LeadDto>(await SendAsync(HttpMethod.Post, "/api/v1/leads", ctx.AdminToken,
            new CreateLeadRequest("Not Yours", $"+44 7{Random.Shared.Next(100_000_000, 999_999_999)}")));
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync(HttpMethod.Post, $"/api/v1/leads/{other.Id}/messages", ctx.EmpToken, new SendWhatsAppMessageRequest("hi"))).StatusCode);

        // Removing the token disables replies with a clear message
        var cleared = await ReadAsync<WhatsAppAccountDto>(await SendAsync(HttpMethod.Patch, $"/api/v1/whatsapp/accounts/{account.WhatsAppAccountId}", ctx.AdminToken,
            new UpdateWhatsAppAccountRequest(AccessToken: "")));
        Assert.False(cleared.HasAccessToken);
        var noToken = await SendAsync(HttpMethod.Post, $"/api/v1/leads/{lead.Id}/messages", ctx.AdminToken, new SendWhatsAppMessageRequest("hi"));
        Assert.Equal(HttpStatusCode.BadRequest, noToken.StatusCode);
    }

    [Fact]
    public async Task SuspendedAccount_InboundWebhookIsNotRouted_UntilReactivated_AndEmployeesCannotManageAccounts()
    {
        var ctx = await ProvisionAsync();
        var phoneNumberId = "8" + Random.Shared.NextInt64(100_000_000_000, 999_999_999_999);
        var account = await ReadAsync<WhatsAppAccountDto>(await SendAsync(HttpMethod.Post, "/api/v1/whatsapp/accounts", ctx.AdminToken,
            new RegisterWhatsAppAccountRequest(phoneNumberId, "waba_s", "Support Line", "+1 555 0101")));

        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Patch, $"/api/v1/whatsapp/accounts/{account.WhatsAppAccountId}", ctx.EmpToken,
            new UpdateWhatsAppAccountRequest(Status: WhatsAppAccountStatus.Suspended))).StatusCode);

        var suspended = await ReadAsync<WhatsAppAccountDto>(await SendAsync(HttpMethod.Patch, $"/api/v1/whatsapp/accounts/{account.WhatsAppAccountId}", ctx.AdminToken,
            new UpdateWhatsAppAccountRequest(Status: WhatsAppAccountStatus.Suspended)));
        Assert.Equal(WhatsAppAccountStatus.Suspended, suspended.Status);

        var sender = "15557" + Random.Shared.Next(100000, 999999);
        var inboxId = await PostSignedWebhookAsync(phoneNumberId, sender, "wamid.SUSP_" + Guid.NewGuid().ToString("N")[..8]);
        await ProcessAsync(inboxId); // (the background worker may also pick it up; the outcome is what matters)
        var leads = await ReadAsync<PaginatedResult<LeadDto>>(await SendAsync(HttpMethod.Get, $"/api/v1/leads?search={sender}", ctx.AdminToken));
        Assert.Equal(0, leads.TotalCount);

        await ReadAsync<WhatsAppAccountDto>(await SendAsync(HttpMethod.Patch, $"/api/v1/whatsapp/accounts/{account.WhatsAppAccountId}", ctx.AdminToken,
            new UpdateWhatsAppAccountRequest(Status: WhatsAppAccountStatus.Active)));
        var inboxId2 = await PostSignedWebhookAsync(phoneNumberId, sender, "wamid.ACT_" + Guid.NewGuid().ToString("N")[..8]);
        await ProcessAsync(inboxId2);
        leads = await ReadAsync<PaginatedResult<LeadDto>>(await SendAsync(HttpMethod.Get, $"/api/v1/leads?search={sender}", ctx.AdminToken));
        Assert.Equal(1, leads.TotalCount);
    }

    [Fact]
    public async Task RecentCommentsFeed_IsTenantAndAssignmentScoped_AndCompaniesListShowsRealAdminEmail()
    {
        var ctx = await ProvisionAsync();
        var mine = await ReadAsync<LeadDto>(await SendAsync(HttpMethod.Post, "/api/v1/leads", ctx.AdminToken,
            new CreateLeadRequest("Feed Mine", null, LeadSource.Manual, ctx.EmpId)));
        var notMine = await ReadAsync<LeadDto>(await SendAsync(HttpMethod.Post, "/api/v1/leads", ctx.AdminToken,
            new CreateLeadRequest("Feed Other", null)));

        Assert.Equal(HttpStatusCode.Created, (await SendAsync(HttpMethod.Post, $"/api/v1/leads/{mine.Id}/comments", ctx.AdminToken, new CreateCommentRequest("note on mine"))).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await SendAsync(HttpMethod.Post, $"/api/v1/leads/{notMine.Id}/comments", ctx.AdminToken, new CreateCommentRequest("note on other"))).StatusCode);

        var adminFeed = await ReadAsync<List<RecentCommentDto>>(await SendAsync(HttpMethod.Get, "/api/v1/comments/recent", ctx.AdminToken));
        Assert.Equal(2, adminFeed.Count);
        Assert.Equal("note on other", adminFeed[0].Body); // newest first
        Assert.Equal("Feed Other", adminFeed[0].LeadCustomerName);

        var empFeed = await ReadAsync<List<RecentCommentDto>>(await SendAsync(HttpMethod.Get, "/api/v1/comments/recent", ctx.EmpToken));
        var only = Assert.Single(empFeed);
        Assert.Equal(mine.Id, only.LeadId);

        var po = await LoginAsync("platform.owner@minicrm.local", "Platform@Admin123!");
        var companies = await ReadAsync<List<CompanySummaryDto>>(await SendAsync(HttpMethod.Get, "/api/v1/platform/companies", po));
        Assert.Contains(companies, c => c.AdminEmail == ctx.AdminEmail);
        Assert.DoesNotContain(companies, c => c.AdminEmail != null && c.AdminEmail.EndsWith("@company.com"));
    }

    private async Task<Guid> PostSignedWebhookAsync(string phoneNumberId, string from, string messageId)
    {
        var payload = new WhatsAppWebhookPayload
        {
            Object = "whatsapp_business_account",
            Entry = new List<WhatsAppWebhookEntry>
            {
                new()
                {
                    Id = "waba",
                    Changes = new List<WhatsAppWebhookChange>
                    {
                        new()
                        {
                            Field = "messages",
                            Value = new WhatsAppWebhookValue
                            {
                                Metadata = new WhatsAppWebhookMetadata { PhoneNumberId = phoneNumberId, DisplayPhoneNumber = "+15550101" },
                                Messages = new List<WhatsAppWebhookMessage>
                                {
                                    new() { Id = messageId, From = from, Type = "text", Text = new WhatsAppTextMessage { Body = "hello" }, Timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString() }
                                }
                            }
                        }
                    }
                }
            }
        };

        var bytes = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(payload));
        var secret = _factory.Services.GetRequiredService<IConfiguration>()["WhatsApp:AppSecret"]!;
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = new MediaTypeHeaderValue("application/json");
        content.Headers.Add("X-Hub-Signature-256", "sha256=" + Convert.ToHexString(hmac.ComputeHash(bytes)).ToLowerInvariant());

        var response = await _client.PostAsync("/api/v1/webhooks/whatsapp", content);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<JsonElement>(_json)).GetProperty("inboxId").GetGuid();
    }

    private async Task<bool> ProcessAsync(Guid inboxId)
    {
        using var scope = _factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<IWhatsAppInboxProcessor>().ProcessInboxItemAsync(inboxId);
    }
}
