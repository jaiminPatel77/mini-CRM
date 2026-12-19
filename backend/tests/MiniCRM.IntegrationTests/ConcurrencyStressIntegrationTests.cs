using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Enums;
using Xunit;

namespace MiniCRM.IntegrationTests;

public class ConcurrencyStressIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _jsonOptions = CustomWebApplicationFactory.JsonOptions;

    public ConcurrencyStressIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
        factory.EnsureDatabaseInitialized();
    }

    private async Task<string> GetTokenAsync(string email, string password)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email,
            password
        });

        response.EnsureSuccessStatusCode();
        var json = await response.Content.ReadFromJsonAsync<JsonElement>(_jsonOptions);
        return json.GetProperty("accessToken").GetString()!;
    }

    [Fact]
    public async Task ConcurrentStatusUpdates_TenSimultaneousRequests_ExactlyOneWinsNineGetConflict()
    {
        // 1. Setup Company and Admin
        var platformToken = await GetTokenAsync("platform.owner@minicrm.local", "Platform@Admin123!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", platformToken);

        var code = "CC" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compResp = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "Concurrency Corp",
            CompanyCode: code,
            AdminFullName: "Concurrency Admin",
            AdminEmail: $"admin_{code.ToLower()}@concurrency.local",
            AdminPassword: "Garnet-Willow-Raft-35"
        ));
        compResp.EnsureSuccessStatusCode();

        var adminToken = await GetTokenAsync($"admin_{code.ToLower()}@concurrency.local", "Garnet-Willow-Raft-35");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        // 2. Create a lead (Version = 1, Status = New)
        var createResp = await _client.PostAsJsonAsync("/api/v1/leads", new CreateLeadRequest(
            CustomerName: "Race Condition Subject",
            PhoneNumber: "+15557778888",
            Source: LeadSource.Manual
        ));
        createResp.EnsureSuccessStatusCode();
        var lead = await createResp.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);
        Assert.NotNull(lead);
        Assert.Equal(1, lead.Version);
        Assert.Equal(LeadStatus.New, lead.Status);

        // 3. Launch 10 simultaneous status change requests all with ExpectedVersion = 1
        int concurrencyCount = 10;
        var tasks = new List<Task<HttpResponseMessage>>();

        for (int i = 0; i < concurrencyCount; i++)
        {
            var targetStatus = (i % 2 == 0) ? LeadStatus.Interested : LeadStatus.Contacted;
            var request = new UpdateLeadStatusRequest(
                TargetStatus: targetStatus,
                ExpectedVersion: 1, // All expect version 1
                Source: "StressTest"
            );

            // Execute concurrent requests
            tasks.Add(Task.Run(async () =>
            {
                var clientClone = _factory.CreateClient();
                clientClone.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
                return await clientClone.PatchAsJsonAsync($"/api/v1/leads/{lead.Id}/status", request);
            }));
        }

        var responses = await Task.WhenAll(tasks);

        var details = string.Join("; ", responses.Select((r, idx) => $"[{idx}]={r.StatusCode}"));

        // 4. Validate exact outcome: 1 OK, 9 Conflicts
        int successCount = responses.Count(r => r.StatusCode == HttpStatusCode.OK);
        int conflictCount = responses.Count(r => r.StatusCode == HttpStatusCode.Conflict);

        Assert.True(conflictCount == concurrencyCount - 1, $"Expected {concurrencyCount - 1} conflicts, got {conflictCount}. Success: {successCount}. All: {details}");
        Assert.Equal(1, successCount);

        // 5. Verify database state: Version is exactly 2
        var refreshedLead = await _client.GetFromJsonAsync<LeadDto>($"/api/v1/leads/{lead.Id}", _jsonOptions);
        Assert.NotNull(refreshedLead);
        Assert.Equal(2, refreshedLead.Version);
        Assert.True(refreshedLead.Status is LeadStatus.Interested or LeadStatus.Contacted);
    }
}
