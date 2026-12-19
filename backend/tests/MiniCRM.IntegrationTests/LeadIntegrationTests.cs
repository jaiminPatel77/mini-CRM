using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Enums;
using Xunit;

namespace MiniCRM.IntegrationTests;

public class LeadIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _jsonOptions = CustomWebApplicationFactory.JsonOptions;

    public LeadIntegrationTests(CustomWebApplicationFactory factory)
    {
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
    public async Task CompleteLeadLifecycle_Create_Update_Status_ConcurrencyAndIsolation_Succeeds()
    {
        // 1. Login as Platform Owner and provision two companies
        var platformToken = await GetTokenAsync("platform.owner@minicrm.local", "Platform@Admin123!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", platformToken);

        var codeA = "LEA" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compAResponse = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "Acme Leads Corp",
            CompanyCode: codeA,
            AdminFullName: "Acme Admin",
            AdminEmail: $"admin_{codeA.ToLower()}@acmeleads.local",
            AdminPassword: "Harbor-Quill-Badger-16"
        ));
        compAResponse.EnsureSuccessStatusCode();

        var codeB = "LEB" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compBResponse = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "Beta Dynamics",
            CompanyCode: codeB,
            AdminFullName: "Beta Admin",
            AdminEmail: $"admin_{codeB.ToLower()}@betadynamics.local",
            AdminPassword: "Indigo-Pebble-Rocket-83"
        ));
        compBResponse.EnsureSuccessStatusCode();

        // 2. Login as Company A Admin
        var compAToken = await GetTokenAsync($"admin_{codeA.ToLower()}@acmeleads.local", "Harbor-Quill-Badger-16");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", compAToken);

        // 3. Create a new Lead for Company A
        var createResponse = await _client.PostAsJsonAsync("/api/v1/leads", new
        {
            customerName = "Rajesh Sharma",
            phoneNumber = "+919876543210",
            source = (int)LeadSource.Manual,
            firstMessage = "Interested in enterprise CRM tier"
        });
        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);

        var createdLead = await createResponse.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);
        Assert.NotNull(createdLead);
        Assert.Equal("Rajesh Sharma", createdLead.CustomerName);
        Assert.Equal("+919876543210", createdLead.PhoneNumber);
        Assert.Equal(LeadStatus.New, createdLead.Status);
        Assert.Equal(1, createdLead.Version);

        var leadId = createdLead.Id;

        // 4. Verify Lead list returns this lead
        var listResponse = await _client.GetAsync("/api/v1/leads?search=Rajesh");
        Assert.Equal(HttpStatusCode.OK, listResponse.StatusCode);
        var listResult = await listResponse.Content.ReadFromJsonAsync<PaginatedResult<LeadDto>>(_jsonOptions);
        Assert.NotNull(listResult);
        Assert.Single(listResult.Items);
        Assert.Equal(leadId, listResult.Items[0].Id);

        // 5. Verify Activity History recorded LeadCreated
        var activitiesResponse = await _client.GetAsync($"/api/v1/leads/{leadId}/activities");
        Assert.Equal(HttpStatusCode.OK, activitiesResponse.StatusCode);
        var activities = await activitiesResponse.Content.ReadFromJsonAsync<List<LeadActivityDto>>(_jsonOptions);
        Assert.NotNull(activities);
        Assert.NotEmpty(activities);
        Assert.Contains(activities, a => a.ActionType == ActivityActionType.LeadCreated);

        // 6. Update Lead details (optimistic version 1 -> 2)
        var updateResponse = await _client.PatchAsJsonAsync($"/api/v1/leads/{leadId}", new
        {
            customerName = "Rajesh K. Sharma",
            phoneNumber = "+919876543210",
            expectedVersion = 1
        });
        Assert.Equal(HttpStatusCode.OK, updateResponse.StatusCode);
        var updatedLead = await updateResponse.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);
        Assert.NotNull(updatedLead);
        Assert.Equal("Rajesh K. Sharma", updatedLead.CustomerName);
        Assert.Equal(2, updatedLead.Version);

        // 7. Update Lead status to Interested (version 2 -> 3)
        var statusResponse = await _client.PatchAsJsonAsync($"/api/v1/leads/{leadId}/status", new
        {
            targetStatus = (int)LeadStatus.Interested,
            expectedVersion = 2,
            source = "List"
        });
        Assert.Equal(HttpStatusCode.OK, statusResponse.StatusCode);
        var statusUpdatedLead = await statusResponse.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);
        Assert.NotNull(statusUpdatedLead);
        Assert.Equal(LeadStatus.Interested, statusUpdatedLead.Status);
        Assert.Equal(3, statusUpdatedLead.Version);

        // Verify StatusChanged activity was recorded
        var updatedActivitiesResponse = await _client.GetAsync($"/api/v1/leads/{leadId}/activities");
        var updatedActivities = await updatedActivitiesResponse.Content.ReadFromJsonAsync<List<LeadActivityDto>>(_jsonOptions);
        Assert.Contains(updatedActivities!, a => a.ActionType == ActivityActionType.StatusChanged && a.NewValue == "Interested");

        // 8. Test Concurrency Conflict: try to move status with stale expectedVersion = 2
        var conflictResponse = await _client.PatchAsJsonAsync($"/api/v1/leads/{leadId}/status", new
        {
            targetStatus = (int)LeadStatus.Contacted,
            expectedVersion = 2, // Stale! Current is 3
            source = "List"
        });
        Assert.Equal(HttpStatusCode.Conflict, conflictResponse.StatusCode);

        // 9. Test Multi-Tenant Isolation: Login as Company B Admin
        var compBToken = await GetTokenAsync($"admin_{codeB.ToLower()}@betadynamics.local", "Indigo-Pebble-Rocket-83");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", compBToken);

        // Company B should not see Company A's lead
        var compBGetLead = await _client.GetAsync($"/api/v1/leads/{leadId}");
        Assert.Equal(HttpStatusCode.NotFound, compBGetLead.StatusCode);

        var compBList = await _client.GetAsync("/api/v1/leads");
        Assert.Equal(HttpStatusCode.OK, compBList.StatusCode);
        var compBListResult = await compBList.Content.ReadFromJsonAsync<PaginatedResult<LeadDto>>(_jsonOptions);
        Assert.NotNull(compBListResult);
        Assert.Empty(compBListResult.Items);
    }
}

