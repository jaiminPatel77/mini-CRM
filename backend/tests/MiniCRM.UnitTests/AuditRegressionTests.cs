using System.Data.Common;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using MiniCRM.Api.Hubs;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Common.Security;
using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;
using Moq;
using Xunit;

namespace MiniCRM.UnitTests;

/// <summary>Regression tests for defects found in the end-to-end audit (Dec 2026).</summary>
public class AuditRegressionTests
{
    private const string PhoneNumberId = "20987654321";

    private static (SqliteConnection Conn, DbContextOptions<MiniCrmDbContext> Options) CreateDb(params IInterceptor[] interceptors)
    {
        var conn = new SqliteConnection("DataSource=:memory:");
        conn.Open();
        return (conn, BuildOptions(conn, interceptors));
    }

    private static DbContextOptions<MiniCrmDbContext> BuildOptions(DbConnection conn, params IInterceptor[] interceptors) =>
        new DbContextOptionsBuilder<MiniCrmDbContext>().UseSqlite(conn).AddInterceptors(interceptors).Options;

    private static async Task<Guid> SeedCompanyWithAccountAsync(MiniCrmDbContext db)
    {
        var companyId = Guid.NewGuid();
        db.Companies.Add(new Company { CompanyId = companyId, CompanyName = "Audit Co", CompanyCode = "AUD", Status = CompanyStatus.Active });
        db.WhatsAppAccounts.Add(new WhatsAppAccount
        {
            WhatsAppAccountId = Guid.NewGuid(),
            CompanyId = companyId,
            PhoneNumberId = PhoneNumberId,
            WabaId = "waba_audit",
            DisplayName = "Audit Phone",
            DisplayPhoneNumber = "+15550000000",
            Status = WhatsAppAccountStatus.Active
        });
        await db.SaveChangesAsync();
        return companyId;
    }

    private static string BuildPayload(string messageId, string from = "15551230000") => JsonSerializer.Serialize(new WhatsAppWebhookPayload
    {
        Object = "whatsapp_business_account",
        Entry = new List<WhatsAppWebhookEntry>
        {
            new()
            {
                Id = "waba_audit",
                Changes = new List<WhatsAppWebhookChange>
                {
                    new()
                    {
                        Field = "messages",
                        Value = new WhatsAppWebhookValue
                        {
                            Metadata = new WhatsAppWebhookMetadata { PhoneNumberId = PhoneNumberId, DisplayPhoneNumber = "+15550000000" },
                            Messages = new List<WhatsAppWebhookMessage>
                            {
                                new() { Id = messageId, From = from, Type = "text", Text = new WhatsAppTextMessage { Body = "hello" }, Timestamp = "1700000000" }
                            }
                        }
                    }
                }
            }
        }
    });

    /// <summary>Throws on any SaveChanges that inserts a Message (simulates a transient DB failure mid-item).</summary>
    private sealed class FailMessageInsertInterceptor : SaveChangesInterceptor
    {
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
        {
            if (eventData.Context!.ChangeTracker.Entries<Message>().Any(e => e.State == EntityState.Added))
            {
                throw new DbUpdateException("Simulated transient failure while inserting message.");
            }
            return base.SavingChangesAsync(eventData, result, cancellationToken);
        }
    }

    [Fact]
    public async Task InboxProcessor_FailedSave_IsRequeuedForRetry_NotStrandedInProcessing()
    {
        var (conn, failingOptions) = CreateDb(new FailMessageInsertInterceptor());
        using var _ = conn;
        var tenant = new Mock<ITenantContext>().Object;

        Guid inboxId;
        Guid companyId;
        using (var failingDb = new MiniCrmDbContext(failingOptions, tenant))
        {
            failingDb.Database.EnsureCreated();
            companyId = await SeedCompanyWithAccountAsync(failingDb);

            var item = new WhatsAppInboxItem { PayloadJson = BuildPayload("wamid.RETRY_1"), PhoneNumberId = PhoneNumberId };
            failingDb.WhatsAppInbox.Add(item);
            await failingDb.SaveChangesAsync();
            inboxId = item.InboxId;

            var processor = new WhatsAppInboxProcessor(failingDb, Mock.Of<ICrmNotificationService>(), NullLogger<WhatsAppInboxProcessor>.Instance);
            var ok = await processor.ProcessInboxItemAsync(inboxId);
            Assert.False(ok);
        }

        // A fresh context sees the persisted retry bookkeeping (previously the item stayed "Processing" forever)
        using (var db = new MiniCrmDbContext(BuildOptions(conn), tenant))
        {
            var item = await db.WhatsAppInbox.SingleAsync(i => i.InboxId == inboxId);
            Assert.Equal(WhatsAppInboxStatus.Pending, item.Status);
            Assert.Equal(1, item.RetryCount);
            Assert.Contains("Simulated transient failure", item.ErrorMessage);
            Assert.Equal(0, await db.Leads.IgnoreQueryFilters().CountAsync()); // nothing half-written

            // Retry succeeds once the DB is healthy
            var processor = new WhatsAppInboxProcessor(db, Mock.Of<ICrmNotificationService>(), NullLogger<WhatsAppInboxProcessor>.Instance);
            Assert.Equal(1, await processor.ProcessPendingInboxItemsAsync());

            db.ChangeTracker.Clear();
            Assert.Equal(WhatsAppInboxStatus.Processed, (await db.WhatsAppInbox.SingleAsync(i => i.InboxId == inboxId)).Status);
            Assert.Equal(1, await db.Messages.IgnoreQueryFilters().CountAsync(m => m.CompanyId == companyId));
        }
    }

    [Fact]
    public async Task InboxProcessor_RecoversItemsStuckInProcessing_AfterLeaseExpires()
    {
        var (conn, options) = CreateDb();
        using var _ = conn;
        using var db = new MiniCrmDbContext(options, new Mock<ITenantContext>().Object);
        db.Database.EnsureCreated();
        await SeedCompanyWithAccountAsync(db);

        var stale = new WhatsAppInboxItem { PayloadJson = BuildPayload("wamid.STALE_1"), PhoneNumberId = PhoneNumberId, Status = WhatsAppInboxStatus.Processing };
        var fresh = new WhatsAppInboxItem { PayloadJson = BuildPayload("wamid.FRESH_1", "15551239999"), PhoneNumberId = PhoneNumberId, Status = WhatsAppInboxStatus.Processing };
        db.WhatsAppInbox.AddRange(stale, fresh);
        await db.SaveChangesAsync();

        // Simulate: "stale" was claimed long ago by a worker that crashed; "fresh" is being worked on right now.
        var old = DateTime.UtcNow - WhatsAppInboxProcessor.StaleProcessingLease - TimeSpan.FromMinutes(1);
        await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE WhatsAppInbox SET UpdatedAt = {old} WHERE InboxId = {stale.InboxId}");
        await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE WhatsAppInbox SET UpdatedAt = {DateTime.UtcNow} WHERE InboxId = {fresh.InboxId}");
        db.ChangeTracker.Clear();

        var processor = new WhatsAppInboxProcessor(db, Mock.Of<ICrmNotificationService>(), NullLogger<WhatsAppInboxProcessor>.Instance);
        Assert.Equal(1, await processor.ProcessPendingInboxItemsAsync());

        db.ChangeTracker.Clear();
        Assert.Equal(WhatsAppInboxStatus.Processed, (await db.WhatsAppInbox.SingleAsync(i => i.InboxId == stale.InboxId)).Status);
        Assert.Equal(WhatsAppInboxStatus.Processing, (await db.WhatsAppInbox.SingleAsync(i => i.InboxId == fresh.InboxId)).Status);
    }

    [Fact]
    public async Task MessageService_ReturnsMostRecentMessages_InChronologicalOrder()
    {
        var (conn, options) = CreateDb();
        using var _ = conn;
        using var db = new MiniCrmDbContext(options, new Mock<ITenantContext>().Object);
        db.Database.EnsureCreated();
        var companyId = await SeedCompanyWithAccountAsync(db);
        var accountId = (await db.WhatsAppAccounts.IgnoreQueryFilters().SingleAsync()).WhatsAppAccountId;

        var lead = new Lead { LeadId = Guid.NewGuid(), CompanyId = companyId, CustomerName = "Chatty", PhoneNumber = "1", Source = LeadSource.WhatsApp };
        db.Leads.Add(lead);
        var start = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        for (var i = 0; i < 60; i++)
        {
            db.Messages.Add(new Message
            {
                MessageId = Guid.NewGuid(),
                CompanyId = companyId,
                LeadId = lead.LeadId,
                WhatsAppAccountId = accountId,
                WhatsAppMessageId = $"wamid.{i}",
                MessageContent = $"msg {i}",
                MessageType = MessageType.Text,
                Direction = MessageDirection.Inbound,
                ReceivedAt = start.AddMinutes(i)
            });
        }
        await db.SaveChangesAsync();

        var service = new MessageService(db);
        var result = await service.GetMessagesByLeadIdAsync(lead.LeadId, 50);

        Assert.Equal(50, result.Count);
        Assert.Equal("msg 10", result[0].MessageContent);   // oldest of the latest 50
        Assert.Equal("msg 59", result[^1].MessageContent);  // newest message is included
        Assert.True(result.Zip(result.Skip(1)).All(p => p.First.ReceivedAt <= p.Second.ReceivedAt));
    }

    [Theory]
    [InlineData("CompanyAdmin", true)]
    [InlineData("Employee", false)]
    public async Task CrmHub_JoinsUserGroup_AndAdminGroupOnlyForAdmins(string role, bool expectAdminGroup)
    {
        var companyId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var principal = new ClaimsPrincipal(new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
            new Claim("company_id", companyId.ToString()),
            new Claim(ClaimTypes.Role, role)
        }, "TestAuth"));

        var context = new Mock<HubCallerContext>();
        context.Setup(c => c.User).Returns(principal);
        context.Setup(c => c.ConnectionId).Returns("conn-1");
        var groups = new Mock<IGroupManager>();

        var hub = new CrmHub(Mock.Of<ILogger<CrmHub>>()) { Context = context.Object, Groups = groups.Object };
        await hub.OnConnectedAsync();

        groups.Verify(g => g.AddToGroupAsync("conn-1", CrmHub.GetCompanyGroupName(companyId), default), Times.Once);
        groups.Verify(g => g.AddToGroupAsync("conn-1", CrmHub.GetCompanyUserGroupName(companyId, userId), default), Times.Once);
        groups.Verify(g => g.AddToGroupAsync("conn-1", CrmHub.GetCompanyAdminsGroupName(companyId), default),
            expectAdminGroup ? Times.Once() : Times.Never());
    }

    [Theory]
    [InlineData("short1!", false)]                       // too short
    [InlineData("emp@gmail.com", false)]                 // equal to the email
    [InlineData("Sales@Team2026", false)]                // only common words + digits
    [InlineData("123456789012", false)]                  // number sequence
    [InlineData("Quiet-Meadow-Falcon-58", true)]         // long passphrase
    [InlineData("correct horse battery staple", true)]   // spaces allowed, no symbol rule
    public void PasswordPolicy_EnforcesMinimumRules(string password, bool valid)
    {
        var error = PasswordPolicy.Validate(password, "emp@gmail.com");
        Assert.Equal(valid, error == null);
    }
}
