using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR.Client;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.Notifications.Models;
using MiniCRM.Domain.Enums;
using Xunit;

namespace MiniCRM.IntegrationTests;

public class SignalRHubIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _jsonOptions = CustomWebApplicationFactory.JsonOptions;

    public SignalRHubIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
        factory.EnsureDatabaseInitialized();
    }

    private async Task<string> GetTokenAsync(string email, string password)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", new { email, password });
        response.EnsureSuccessStatusCode();
        var json = await response.Content.ReadFromJsonAsync<JsonElement>(_jsonOptions);
        return json.GetProperty("accessToken").GetString()!;
    }

    [Fact]
    public async Task SignalR_TenantIsolation_CompanyAReceivesEvents_CompanyBReceivesNothing()
    {
        // 1. Provision Company A & Company B
        var poToken = await GetTokenAsync("platform.owner@minicrm.local", "Platform@Admin123!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", poToken);

        var codeA = "SRA" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compAResp = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "SignalR Company A",
            CompanyCode: codeA,
            AdminFullName: "Admin A",
            AdminEmail: $"admin_{codeA.ToLower()}@sra.com",
            AdminPassword: "Pewter-Sparrow-Mesa-12"
        ));
        compAResp.EnsureSuccessStatusCode();

        var codeB = "SRB" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compBResp = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "SignalR Company B",
            CompanyCode: codeB,
            AdminFullName: "Admin B",
            AdminEmail: $"admin_{codeB.ToLower()}@srb.com",
            AdminPassword: "Pewter-Sparrow-Mesa-12"
        ));
        compBResp.EnsureSuccessStatusCode();

        // 2. Obtain tokens
        var tokenA = await GetTokenAsync($"admin_{codeA.ToLower()}@sra.com", "Pewter-Sparrow-Mesa-12");
        var tokenB = await GetTokenAsync($"admin_{codeB.ToLower()}@srb.com", "Pewter-Sparrow-Mesa-12");

        // 3. Create HubConnection for Company A and Company B
        var connA = new HubConnectionBuilder()
            .WithUrl(new Uri(_factory.Server.BaseAddress, "/hubs/crm"), options =>
            {
                options.HttpMessageHandlerFactory = _ => _factory.Server.CreateHandler();
                options.AccessTokenProvider = () => Task.FromResult<string?>(tokenA);
            })
            .Build();

        var connB = new HubConnectionBuilder()
            .WithUrl(new Uri(_factory.Server.BaseAddress, "/hubs/crm"), options =>
            {
                options.HttpMessageHandlerFactory = _ => _factory.Server.CreateHandler();
                options.AccessTokenProvider = () => Task.FromResult<string?>(tokenB);
            })
            .Build();

        var receivedByA = new List<string>();
        var receivedByB = new List<string>();

        connA.On<LeadDto>("LeadCreated", lead => receivedByA.Add($"Created:{lead.CustomerName}"));
        connA.On<LeadStatusChangedNotification>("LeadStatusChanged", evt => receivedByA.Add($"StatusChanged:{evt.NewStatus}"));
        connA.On<CommentDto>("LeadCommentAdded", comment => receivedByA.Add($"CommentAdded:{comment.Body}"));

        connB.On<LeadDto>("LeadCreated", lead => receivedByB.Add($"Created:{lead.CustomerName}"));
        connB.On<LeadStatusChangedNotification>("LeadStatusChanged", evt => receivedByB.Add($"StatusChanged:{evt.NewStatus}"));
        connB.On<CommentDto>("LeadCommentAdded", comment => receivedByB.Add($"CommentAdded:{comment.Body}"));

        await connA.StartAsync();
        await connB.StartAsync();

        try
        {
            // 4. Perform actions for Company A
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenA);

            // A) Create Lead
            var createResp = await _client.PostAsJsonAsync("/api/v1/leads", new
            {
                customerName = "Live SignalR Customer",
                phoneNumber = "+919988776600",
                firstMessage = "Testing live push"
            });
            createResp.EnsureSuccessStatusCode();
            var createdLead = await createResp.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);
            Assert.NotNull(createdLead);

            // B) Move Lead Status
            var statusResp = await _client.PatchAsJsonAsync($"/api/v1/leads/{createdLead.Id}/status", new
            {
                targetStatus = LeadStatus.Interested,
                expectedVersion = createdLead.Version,
                source = "Kanban"
            });
            statusResp.EnsureSuccessStatusCode();
            var updatedLead = await statusResp.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);
            Assert.NotNull(updatedLead);

            // C) Add Internal Comment
            var commentResp = await _client.PostAsJsonAsync($"/api/v1/leads/{createdLead.Id}/comments", new
            {
                body = "Internal comment via real-time test"
            });
            commentResp.EnsureSuccessStatusCode();

            // Give SignalR async dispatch a moment
            await Task.Delay(1000);

            // 5. Verify User A received all Company A real-time events
            Assert.Contains(receivedByA, s => s.StartsWith("Created:Live SignalR Customer"));
            Assert.Contains(receivedByA, s => s.StartsWith("StatusChanged:2")); // Interested = 2
            Assert.Contains(receivedByA, s => s.StartsWith("CommentAdded:Internal comment"));

            // 6. Verify User B received NOTHING (Zero Cross-Tenant Leakage)
            Assert.Empty(receivedByB);
        }
        finally
        {
            await connA.StopAsync();
            await connB.StopAsync();
        }
    }
}

