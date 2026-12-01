using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;
using Moq;
using Xunit;

namespace MiniCRM.UnitTests;

public class WhatsAppWebhookTests
{
    private readonly IConfiguration _config;
    private readonly string _appSecret = "test_meta_secret_12345";
    private readonly string _verifyToken = "test_verify_token_54321";

    public WhatsAppWebhookTests()
    {
        var inMemorySettings = new Dictionary<string, string?>
        {
            { "WhatsApp:AppSecret", _appSecret },
            { "WhatsApp:VerifyToken", _verifyToken }
        };

        _config = new ConfigurationBuilder()
            .AddInMemoryCollection(inMemorySettings)
            .Build();
    }

    private string ComputeHmacSha256(byte[] body, string secret)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(body);
        return "sha256=" + Convert.ToHexString(hash).ToLowerInvariant();
    }

    [Fact]
    public void VerifyHubChallenge_ValidParameters_ReturnsTrue()
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var service = new WhatsAppWebhookService(db, _config, NullLogger<WhatsAppWebhookService>.Instance);

        var result = service.VerifyHubChallenge("subscribe", _verifyToken, out var error);

        Assert.True(result);
        Assert.Null(error);
    }

    [Fact]
    public void VerifyHubChallenge_InvalidMode_ReturnsFalseWithError()
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var service = new WhatsAppWebhookService(db, _config, NullLogger<WhatsAppWebhookService>.Instance);

        var result = service.VerifyHubChallenge("unsubscribe", _verifyToken, out var error);

        Assert.False(result);
        Assert.NotNull(error);
        Assert.Contains("subscribe", error);
    }

    [Fact]
    public void VerifyHubChallenge_WrongToken_ReturnsFalseWithError()
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var service = new WhatsAppWebhookService(db, _config, NullLogger<WhatsAppWebhookService>.Instance);

        var result = service.VerifyHubChallenge("subscribe", "wrong_token", out var error);

        Assert.False(result);
        Assert.NotNull(error);
        Assert.Contains("verify_token", error);
    }

    [Fact]
    public void VerifySignature_ValidSignature_ReturnsTrue()
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var service = new WhatsAppWebhookService(db, _config, NullLogger<WhatsAppWebhookService>.Instance);

        var bodyBytes = Encoding.UTF8.GetBytes("{\"object\":\"whatsapp_business_account\"}");
        var signature = ComputeHmacSha256(bodyBytes, _appSecret);

        var result = service.VerifySignature(bodyBytes, signature);

        Assert.True(result);
    }

    [Fact]
    public void VerifySignature_TamperedBody_ReturnsFalse()
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var service = new WhatsAppWebhookService(db, _config, NullLogger<WhatsAppWebhookService>.Instance);

        var originalBody = Encoding.UTF8.GetBytes("{\"test\":\"original\"}");
        var tamperedBody = Encoding.UTF8.GetBytes("{\"test\":\"tampered\"}");
        var signature = ComputeHmacSha256(originalBody, _appSecret);

        var result = service.VerifySignature(tamperedBody, signature);

        Assert.False(result);
    }

    [Fact]
    public void VerifySignature_WrongSecret_ReturnsFalse()
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var service = new WhatsAppWebhookService(db, _config, NullLogger<WhatsAppWebhookService>.Instance);

        var bodyBytes = Encoding.UTF8.GetBytes("{\"object\":\"whatsapp_business_account\"}");
        var signature = ComputeHmacSha256(bodyBytes, "wrong_secret");

        var result = service.VerifySignature(bodyBytes, signature);

        Assert.False(result);
    }

    [Fact]
    public void VerifySignature_MalformedHeader_ReturnsFalseWithoutThrowing()
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var service = new WhatsAppWebhookService(db, _config, NullLogger<WhatsAppWebhookService>.Instance);

        var bodyBytes = Encoding.UTF8.GetBytes("{\"object\":\"whatsapp_business_account\"}");

        Assert.False(service.VerifySignature(bodyBytes, null));
        Assert.False(service.VerifySignature(bodyBytes, ""));
        Assert.False(service.VerifySignature(bodyBytes, "invalid_header"));
        Assert.False(service.VerifySignature(bodyBytes, "sha256=not_a_hex_string_zzz"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void VerifyHubChallenge_MissingOrEmptyConfigToken_FailClosed(string? emptyToken)
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                { "WhatsApp:VerifyToken", emptyToken }
            })
            .Build();

        var service = new WhatsAppWebhookService(db, config, NullLogger<WhatsAppWebhookService>.Instance);

        var result = service.VerifyHubChallenge("subscribe", "any_token", out var error);

        Assert.False(result);
        Assert.NotNull(error);
        Assert.Contains("not configured", error);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void VerifySignature_MissingOrEmptyConfigSecret_FailClosed(string? emptySecret)
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                { "WhatsApp:AppSecret", emptySecret }
            })
            .Build();

        var service = new WhatsAppWebhookService(db, config, NullLogger<WhatsAppWebhookService>.Instance);

        var bodyBytes = Encoding.UTF8.GetBytes("{\"object\":\"whatsapp_business_account\"}");
        // Even if attacker signs payload with HMAC using an empty key:
        var emptyKeySignature = ComputeHmacSha256(bodyBytes, "");

        Assert.False(service.VerifySignature(bodyBytes, emptyKeySignature));
    }

    [Fact]
    public async Task ProcessInboxItem_UnknownAccount_FlagsAsFailedWithoutMisrouting()
    {
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);
        db.Database.EnsureCreated();

        var notificationMock = new Mock<ICrmNotificationService>();
        var processor = new WhatsAppInboxProcessor(db, notificationMock.Object, NullLogger<WhatsAppInboxProcessor>.Instance);

        var payload = new WhatsAppWebhookPayload
        {
            Object = "whatsapp_business_account",
            Entry = new List<WhatsAppWebhookEntry>
            {
                new()
                {
                    Id = "waba_unknown",
                    Changes = new List<WhatsAppWebhookChange>
                    {
                        new()
                        {
                            Field = "messages",
                            Value = new WhatsAppWebhookValue
                            {
                                Metadata = new WhatsAppWebhookMetadata
                                {
                                    PhoneNumberId = "unregistered_phone_id_999",
                                    DisplayPhoneNumber = "+1555000999"
                                },
                                Messages = new List<WhatsAppWebhookMessage>
                                {
                                    new()
                                    {
                                        Id = "wamid.UNKNOWN123",
                                        From = "15551234567",
                                        Type = "text",
                                        Text = new WhatsAppTextMessage { Body = "Hello" },
                                        Timestamp = "1700000000"
                                    }
                                }
                            }
                        }
                    }
                }
            }
        };

        var inboxItem = new WhatsAppInboxItem
        {
            InboxId = Guid.NewGuid(),
            PayloadJson = JsonSerializer.Serialize(payload),
            Status = WhatsAppInboxStatus.Pending,
            PhoneNumberId = "unregistered_phone_id_999",
            ReceivedAtUtc = DateTime.UtcNow
        };
        db.WhatsAppInbox.Add(inboxItem);
        await db.SaveChangesAsync();

        var success = await processor.ProcessInboxItemAsync(inboxItem.InboxId);

        Assert.False(success);
        var refreshed = await db.WhatsAppInbox.FindAsync(inboxItem.InboxId);
        Assert.NotNull(refreshed);
        Assert.Equal(WhatsAppInboxStatus.Failed, refreshed.Status);
        Assert.Contains("Unknown WhatsApp account", refreshed.ErrorMessage);

        // Zero leads created
        Assert.Equal(0, await db.Leads.CountAsync());
    }

    [Fact]
    public async Task ProcessInboxItem_ValidMessage_CreatesLeadAndMessageIdempotently()
    {
        var companyId = Guid.NewGuid();
        var tenantMock = new Mock<ITenantContext>();
        using var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        var options = new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).Options;
        using var db = new MiniCrmDbContext(options, tenantMock.Object);
        db.Database.EnsureCreated();

        var company = new Company
        {
            CompanyId = companyId,
            CompanyName = "Test Company",
            CompanyCode = "TC",
            Status = CompanyStatus.Active
        };
        db.Companies.Add(company);

        var account = new WhatsAppAccount
        {
            WhatsAppAccountId = Guid.NewGuid(),
            CompanyId = companyId,
            PhoneNumberId = "10987654321",
            WabaId = "waba_101",
            DisplayName = "Test Phone",
            DisplayPhoneNumber = "+1555109876",
            Status = WhatsAppAccountStatus.Active
        };
        db.WhatsAppAccounts.Add(account);
        await db.SaveChangesAsync();

        var notificationMock = new Mock<ICrmNotificationService>();
        var processor = new WhatsAppInboxProcessor(db, notificationMock.Object, NullLogger<WhatsAppInboxProcessor>.Instance);

        var messageId = "wamid.IDEMPOTENT_TEST_001";
        var payload = new WhatsAppWebhookPayload
        {
            Object = "whatsapp_business_account",
            Entry = new List<WhatsAppWebhookEntry>
            {
                new()
                {
                    Id = "waba_101",
                    Changes = new List<WhatsAppWebhookChange>
                    {
                        new()
                        {
                            Field = "messages",
                            Value = new WhatsAppWebhookValue
                            {
                                Metadata = new WhatsAppWebhookMetadata
                                {
                                    PhoneNumberId = "10987654321",
                                    DisplayPhoneNumber = "+1555109876"
                                },
                                Contacts = new List<WhatsAppWebhookContact>
                                {
                                    new()
                                    {
                                        WaId = "15559876543",
                                        Profile = new WhatsAppWebhookProfile { Name = "Alice Smith" }
                                    }
                                },
                                Messages = new List<WhatsAppWebhookMessage>
                                {
                                    new()
                                    {
                                        Id = messageId,
                                        From = "15559876543",
                                        Type = "text",
                                        Text = new WhatsAppTextMessage { Body = "I want to purchase a subscription." },
                                        Timestamp = "1700000000"
                                    }
                                }
                            }
                        }
                    }
                }
            }
        };

        var inboxItem = new WhatsAppInboxItem
        {
            InboxId = Guid.NewGuid(),
            PayloadJson = JsonSerializer.Serialize(payload),
            Status = WhatsAppInboxStatus.Pending,
            PhoneNumberId = "10987654321",
            ReceivedAtUtc = DateTime.UtcNow
        };
        db.WhatsAppInbox.Add(inboxItem);
        await db.SaveChangesAsync();

        // First ingestion: creates lead and message
        var success = await processor.ProcessInboxItemAsync(inboxItem.InboxId);
        Assert.True(success);

        var lead = await db.Leads.FirstOrDefaultAsync(l => l.CompanyId == companyId);
        Assert.NotNull(lead);
        Assert.Equal("Alice Smith", lead.CustomerName);
        Assert.Equal("15559876543", lead.PhoneNumber);
        Assert.Equal(LeadStatus.New, lead.Status);
        Assert.Equal(LeadSource.WhatsApp, lead.Source);
        Assert.Equal("I want to purchase a subscription.", lead.FirstMessage);
        Assert.Equal("I want to purchase a subscription.", lead.LastMessage);

        var msg = await db.Messages.FirstOrDefaultAsync(m => m.CompanyId == companyId);
        Assert.NotNull(msg);
        Assert.Equal(messageId, msg.WhatsAppMessageId);
        Assert.Equal(MessageDirection.Inbound, msg.Direction);

        // Second ingestion with duplicate message ID: verify idempotency
        var inboxItem2 = new WhatsAppInboxItem
        {
            InboxId = Guid.NewGuid(),
            PayloadJson = JsonSerializer.Serialize(payload),
            Status = WhatsAppInboxStatus.Pending,
            PhoneNumberId = "10987654321",
            ReceivedAtUtc = DateTime.UtcNow
        };
        db.WhatsAppInbox.Add(inboxItem2);
        await db.SaveChangesAsync();

        var success2 = await processor.ProcessInboxItemAsync(inboxItem2.InboxId);
        Assert.True(success2);

        // Verify no duplicate lead or message was inserted
        Assert.Equal(1, await db.Leads.CountAsync(l => l.CompanyId == companyId));
        Assert.Equal(1, await db.Messages.CountAsync(m => m.CompanyId == companyId));

        // SignalR was called on first ingestion
        notificationMock.Verify(n => n.PublishMessageReceivedAsync(companyId, It.IsAny<MessageDto>(), It.IsAny<CancellationToken>()), Times.Once);
        notificationMock.Verify(n => n.PublishLeadCreatedAsync(companyId, It.IsAny<LeadDto>(), It.IsAny<CancellationToken>()), Times.Once);
    }
}
