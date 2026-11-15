using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Entities;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using Xunit;

namespace MiniCRM.IntegrationTests;

public class WebhookResilienceIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public WebhookResilienceIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
        factory.EnsureDatabaseInitialized();
    }

    [Fact]
    public async Task WebhookProcessor_MalformedPayload_RetriesAndEventuallyFailsGracefullyWithoutCrashing()
    {
        var inboxId = Guid.NewGuid();

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();

            // Insert a malformed/corrupted payload item
            var malformedItem = new WhatsAppInboxItem
            {
                InboxId = inboxId,
                PayloadJson = "{ corrupt_json_not_valid_meta_format: true ???",
                Status = WhatsAppInboxStatus.Pending,
                RetryCount = 0,
                ReceivedAtUtc = DateTime.UtcNow,
                CreatedAt = DateTime.UtcNow
            };
            db.WhatsAppInbox.Add(malformedItem);
            await db.SaveChangesAsync();
        }

        // Process item 3 times to trigger retry threshold
        for (int retry = 1; retry <= 3; retry++)
        {
            using var scope = _factory.Services.CreateScope();
            var processor = scope.ServiceProvider.GetRequiredService<IWhatsAppInboxProcessor>();

            var processed = await processor.ProcessInboxItemAsync(inboxId);
            Assert.False(processed); // Fails gracefully without throwing unhandled exceptions
        }

        // Verify final state
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();
            var item = await db.WhatsAppInbox.FindAsync(inboxId);

            Assert.NotNull(item);
            Assert.Equal(3, item.RetryCount);
            Assert.Equal(WhatsAppInboxStatus.Failed, item.Status);
            Assert.NotNull(item.ErrorMessage);
            Assert.NotEmpty(item.ErrorMessage);
        }
    }
}

