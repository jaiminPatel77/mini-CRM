using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;
using Moq;
using Xunit;

namespace MiniCRM.UnitTests;

/// <summary>Tests for the enterprise audit (Dec 2026) WhatsApp / platform metric changes.</summary>
public class EnterpriseAuditTests
{
    private static IConfiguration Config(params (string Key, string? Value)[] values) =>
        new ConfigurationBuilder().AddInMemoryCollection(values.Select(v => new KeyValuePair<string, string?>(v.Key, v.Value))).Build();

    // ---------- Token protection ----------

    [Fact]
    public void TokenProtector_RoundTrips_IsNonDeterministic_AndRejectsTampering()
    {
        var protector = new WhatsAppTokenProtector(Config(("Jwt:SigningKey", "unit-test-signing-key-that-is-long-enough-1234")));

        var a = protector.Protect("EAAG-secret-token");
        var b = protector.Protect("EAAG-secret-token");

        Assert.StartsWith("enc:v1:", a);
        Assert.NotEqual(a, b); // random nonce
        Assert.DoesNotContain("EAAG-secret-token", a);
        Assert.Equal("EAAG-secret-token", protector.Unprotect(a));

        var tampered = a[..^4] + (a[^4] == 'A' ? "BAAA" : "AAAA");
        Assert.Null(protector.Unprotect(tampered));

        // Legacy plaintext rows (stored before encryption existed) still work and are flagged as unprotected
        Assert.Equal("legacy-plain", protector.Unprotect("legacy-plain"));
        Assert.False(protector.IsProtected("legacy-plain"));
        Assert.Null(protector.Unprotect(null));
    }

    [Fact]
    public void TokenProtector_DedicatedKey_TakesPrecedence_AndDifferentKeysCannotDecrypt()
    {
        var withDedicated = new WhatsAppTokenProtector(Config(("WhatsApp:TokenEncryptionKey", "dedicated-key"), ("Jwt:SigningKey", "jwt-key-jwt-key-jwt-key-jwt-key-jwt-key")));
        var jwtOnly = new WhatsAppTokenProtector(Config(("Jwt:SigningKey", "jwt-key-jwt-key-jwt-key-jwt-key-jwt-key")));

        var cipher = withDedicated.Protect("tok");
        Assert.Equal("tok", withDedicated.Unprotect(cipher));
        Assert.Null(jwtOnly.Unprotect(cipher));

        Assert.Throws<InvalidOperationException>(() => new WhatsAppTokenProtector(Config()));
    }

    // ---------- Cloud API sender (no real Meta calls) ----------

    private sealed class StubHandler : HttpMessageHandler
    {
        private readonly HttpStatusCode _status;
        private readonly string _body;
        public HttpRequestMessage? Request { get; private set; }
        public string? RequestBody { get; private set; }

        public StubHandler(HttpStatusCode status, string body)
        {
            _status = status;
            _body = body;
        }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Request = request;
            RequestBody = request.Content == null ? null : await request.Content.ReadAsStringAsync(cancellationToken);
            return new HttpResponseMessage(_status) { Content = new StringContent(_body, Encoding.UTF8, "application/json") };
        }
    }

    [Fact]
    public async Task CloudApiSender_PostsGraphApiTextMessage_AndReturnsWamid()
    {
        var handler = new StubHandler(HttpStatusCode.OK, """{"messaging_product":"whatsapp","messages":[{"id":"wamid.ABC123"}]}""");
        var sender = new WhatsAppCloudApiSender(new HttpClient(handler),
            Config(("WhatsApp:ApiBaseUrl", "https://graph.test.local/"), ("WhatsApp:ApiVersion", "v22.0")),
            NullLogger<WhatsAppCloudApiSender>.Instance);

        var result = await sender.SendTextAsync("1234567890", "TOKEN-xyz", "919876543210", "Hello there");

        Assert.True(result.Success);
        Assert.Equal("wamid.ABC123", result.WhatsAppMessageId);
        Assert.Equal(HttpMethod.Post, handler.Request!.Method);
        Assert.Equal("https://graph.test.local/v22.0/1234567890/messages", handler.Request.RequestUri!.ToString());
        Assert.Equal("Bearer", handler.Request.Headers.Authorization!.Scheme);
        Assert.Equal("TOKEN-xyz", handler.Request.Headers.Authorization.Parameter);

        using var json = JsonDocument.Parse(handler.RequestBody!);
        Assert.Equal("whatsapp", json.RootElement.GetProperty("messaging_product").GetString());
        Assert.Equal("919876543210", json.RootElement.GetProperty("to").GetString());
        Assert.Equal("text", json.RootElement.GetProperty("type").GetString());
        Assert.Equal("Hello there", json.RootElement.GetProperty("text").GetProperty("body").GetString());
    }

    [Theory]
    [InlineData("""{"error":{"message":"Re-engagement message","code":131047}}""", "24-hour")]
    [InlineData("""{"error":{"message":"Invalid OAuth access token","code":190}}""", "Invalid OAuth access token (Meta error 190)")]
    [InlineData("not json", "HTTP 400")]
    public async Task CloudApiSender_MapsGraphErrors_ToReadableMessages(string body, string expected)
    {
        var sender = new WhatsAppCloudApiSender(new HttpClient(new StubHandler(HttpStatusCode.BadRequest, body)), Config(), NullLogger<WhatsAppCloudApiSender>.Instance);
        var result = await sender.SendTextAsync("1", "t", "2", "x");
        Assert.False(result.Success);
        Assert.Contains(expected, result.Error);
        Assert.Equal(400, result.StatusCode);
    }

    // ---------- Inbox routing ----------

    private static (SqliteConnection, MiniCrmDbContext) CreateDb()
    {
        var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var db = new MiniCrmDbContext(new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options, new Mock<ITenantContext>().Object);
        db.Database.EnsureCreated();
        return (conn, db);
    }

    private static string Payload(params (string PhoneNumberId, string From, string MessageId)[] changes) => JsonSerializer.Serialize(new WhatsAppWebhookPayload
    {
        Object = "whatsapp_business_account",
        Entry = new List<WhatsAppWebhookEntry>
        {
            new()
            {
                Id = "waba",
                Changes = changes.Select(c => new WhatsAppWebhookChange
                {
                    Field = "messages",
                    Value = new WhatsAppWebhookValue
                    {
                        Metadata = new WhatsAppWebhookMetadata { PhoneNumberId = c.PhoneNumberId },
                        Messages = new List<WhatsAppWebhookMessage>
                        {
                            new() { Id = c.MessageId, From = c.From, Type = "text", Text = new WhatsAppTextMessage { Body = "hi" }, Timestamp = "1700000000" }
                        }
                    }
                }).ToList()
            }
        }
    });

    [Fact]
    public async Task InboxProcessor_RoutesKnownChanges_WhenAnotherChangeIsUnknown_AndMatchesPlusPrefixedLeadPhone()
    {
        var (conn, db) = CreateDb();
        using var _ = conn;
        using var __ = db;

        var companyId = Guid.NewGuid();
        db.Companies.Add(new Company { CompanyId = companyId, CompanyName = "Route Co", CompanyCode = "RTE", Status = CompanyStatus.Active });
        db.WhatsAppAccounts.Add(new WhatsAppAccount { CompanyId = companyId, PhoneNumberId = "111", WabaId = "w", DisplayName = "d", DisplayPhoneNumber = "p" });
        // Manually created lead saved in E.164 format with a leading "+"
        var existing = new Lead { CompanyId = companyId, CustomerName = "Existing", PhoneNumber = "+919812345678", Source = LeadSource.Manual };
        db.Leads.Add(existing);
        var item = new WhatsAppInboxItem { PayloadJson = Payload(("111", "919812345678", "wamid.R1"), ("999", "15550001111", "wamid.R2")) };
        db.WhatsAppInbox.Add(item);
        await db.SaveChangesAsync();

        var processor = new WhatsAppInboxProcessor(db, Mock.Of<ICrmNotificationService>(), NullLogger<WhatsAppInboxProcessor>.Instance);
        Assert.True(await processor.ProcessInboxItemAsync(item.InboxId));

        db.ChangeTracker.Clear();
        var saved = await db.WhatsAppInbox.SingleAsync(i => i.InboxId == item.InboxId);
        Assert.Equal(WhatsAppInboxStatus.Processed, saved.Status);
        Assert.Contains("Partially routed", saved.ErrorMessage);

        // No duplicate lead: the "+"-prefixed manual lead was matched and linked to the WhatsApp sender
        var leads = await db.Leads.IgnoreQueryFilters().Where(l => l.CompanyId == companyId).ToListAsync();
        var lead = Assert.Single(leads);
        Assert.Equal(existing.LeadId, lead.LeadId);
        Assert.Equal("919812345678", lead.WhatsAppUserId);
        Assert.Equal(1, await db.Messages.IgnoreQueryFilters().CountAsync(m => m.LeadId == existing.LeadId));
    }

    [Fact]
    public async Task InboxProcessor_DoesNotRouteToSuspendedAccount()
    {
        var (conn, db) = CreateDb();
        using var _ = conn;
        using var __ = db;

        var companyId = Guid.NewGuid();
        db.Companies.Add(new Company { CompanyId = companyId, CompanyName = "Susp Co", CompanyCode = "SUS", Status = CompanyStatus.Active });
        db.WhatsAppAccounts.Add(new WhatsAppAccount { CompanyId = companyId, PhoneNumberId = "222", WabaId = "w", DisplayName = "d", DisplayPhoneNumber = "p", Status = WhatsAppAccountStatus.Suspended });
        var item = new WhatsAppInboxItem { PayloadJson = Payload(("222", "15550002222", "wamid.S1")) };
        db.WhatsAppInbox.Add(item);
        await db.SaveChangesAsync();

        var processor = new WhatsAppInboxProcessor(db, Mock.Of<ICrmNotificationService>(), NullLogger<WhatsAppInboxProcessor>.Instance);
        Assert.False(await processor.ProcessInboxItemAsync(item.InboxId));

        db.ChangeTracker.Clear();
        var saved = await db.WhatsAppInbox.SingleAsync(i => i.InboxId == item.InboxId);
        Assert.Equal(WhatsAppInboxStatus.Failed, saved.Status);
        Assert.Contains("Suspended", saved.ErrorMessage);
        Assert.Equal(0, await db.Leads.IgnoreQueryFilters().CountAsync());
    }

    // ---------- Dashboard "today" follows the caller's local calendar ----------

    [Fact]
    public async Task DashboardSummary_LeadsToday_UsesCallerTimezone()
    {
        var (conn, db) = CreateDb();
        using var _ = conn;
        using var __ = db;

        const int istOffset = 330; // UTC+05:30
        var offset = TimeSpan.FromMinutes(istOffset);
        var localMidnightUtc = DateTime.SpecifyKind((DateTime.UtcNow + offset).Date - offset, DateTimeKind.Utc);

        var companyId = Guid.NewGuid();
        db.Companies.Add(new Company { CompanyId = companyId, CompanyName = "Tz Co", CompanyCode = "TZ", Status = CompanyStatus.Active });
        db.Leads.Add(new Lead { CompanyId = companyId, CustomerName = "After local midnight", CreatedAt = localMidnightUtc.AddMinutes(1) });
        db.Leads.Add(new Lead { CompanyId = companyId, CustomerName = "Before local midnight", CreatedAt = localMidnightUtc.AddMinutes(-1) });
        await db.SaveChangesAsync();

        var service = new DashboardService(db);
        var local = await service.GetSummaryAsync(false, null, istOffset);
        Assert.Equal(1, local.LeadsCreatedToday);
    }

    // ---------- Platform dashboard metrics are computed, not hardcoded ----------

    [Fact]
    public async Task PlatformSummary_ComputesSyncHealthAndAlertsFromInbox()
    {
        var (conn, db) = CreateDb();
        using var _ = conn;
        using var __ = db;
        var service = new CompanyService(db, new PasswordHasherService());

        var empty = await service.GetPlatformSummaryAsync();
        Assert.Equal(100.0, empty.SyncHealthPercentage);
        Assert.Equal(0, empty.SystemAlertsCount);

        var now = DateTime.UtcNow;
        for (var i = 0; i < 3; i++) db.WhatsAppInbox.Add(new WhatsAppInboxItem { Status = WhatsAppInboxStatus.Processed, ReceivedAtUtc = now.AddHours(-1) });
        db.WhatsAppInbox.Add(new WhatsAppInboxItem { Status = WhatsAppInboxStatus.Failed, ReceivedAtUtc = now.AddHours(-2) });
        db.WhatsAppInbox.Add(new WhatsAppInboxItem { Status = WhatsAppInboxStatus.Pending, ReceivedAtUtc = now.AddHours(-1) });   // stuck
        db.WhatsAppInbox.Add(new WhatsAppInboxItem { Status = WhatsAppInboxStatus.Pending, ReceivedAtUtc = now });                // fresh, not an alert
        db.WhatsAppInbox.Add(new WhatsAppInboxItem { Status = WhatsAppInboxStatus.Failed, ReceivedAtUtc = now.AddDays(-30) });    // outside window
        await db.SaveChangesAsync();

        var summary = await service.GetPlatformSummaryAsync();
        Assert.Equal(75.0, summary.SyncHealthPercentage);
        Assert.Equal(2, summary.SystemAlertsCount);
    }
}
