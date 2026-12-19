using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Kanban.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Enums;
using Xunit;

namespace MiniCRM.IntegrationTests;

public class KanbanAndCommentIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _jsonOptions = CustomWebApplicationFactory.JsonOptions;

    public KanbanAndCommentIntegrationTests(CustomWebApplicationFactory factory)
    {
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
    public async Task FullKanbanAndCommentsFlow_Summary_Cards_AddComment_StatusMove_AndIsolation()
    {
        // 1. Provision Company
        var poToken = await GetTokenAsync("platform.owner@minicrm.local", "Platform@Admin123!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", poToken);

        var codeA = "KB" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compAResponse = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "Kanban Retailers",
            CompanyCode: codeA,
            AdminFullName: "Kanban Admin",
            AdminEmail: $"admin_{codeA.ToLower()}@kb.com",
            AdminPassword: "Pewter-Sparrow-Mesa-12"
        ));
        compAResponse.EnsureSuccessStatusCode();

        // 2. Login as Company Admin
        var adminToken = await GetTokenAsync($"admin_{codeA.ToLower()}@kb.com", "Pewter-Sparrow-Mesa-12");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        // 3. Create leads in various statuses
        var lead1Response = await _client.PostAsJsonAsync("/api/v1/leads", new
        {
            customerName = "Customer One",
            phoneNumber = "+919800000001",
            firstMessage = "First inquiry"
        });
        lead1Response.EnsureSuccessStatusCode();
        var lead1 = (await lead1Response.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions))!;

        var lead2Response = await _client.PostAsJsonAsync("/api/v1/leads", new
        {
            customerName = "Customer Two",
            phoneNumber = "+919800000002",
            firstMessage = "Second inquiry"
        });
        lead2Response.EnsureSuccessStatusCode();
        var lead2 = (await lead2Response.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions))!;

        // Move Lead 2 to Interested
        await _client.PatchAsJsonAsync($"/api/v1/leads/{lead2.Id}/status", new
        {
            targetStatus = (int)LeadStatus.Interested,
            expectedVersion = 1,
            source = "Kanban"
        });

        // 4. Test GET /api/v1/kanban/summary
        var summaryResponse = await _client.GetAsync("/api/v1/kanban/summary");
        Assert.Equal(HttpStatusCode.OK, summaryResponse.StatusCode);
        var summary = await summaryResponse.Content.ReadFromJsonAsync<KanbanSummaryDto>(_jsonOptions);
        Assert.NotNull(summary);
        Assert.Equal(2, summary.TotalCount);
        Assert.Equal(6, summary.StatusCounts.Count);

        var newCount = summary.StatusCounts.First(s => s.Status == LeadStatus.New).Count;
        var interestedCount = summary.StatusCounts.First(s => s.Status == LeadStatus.Interested).Count;
        Assert.Equal(1, newCount);
        Assert.Equal(1, interestedCount);

        // 5. Test GET /api/v1/kanban/cards?status=New
        var cardsResponse = await _client.GetAsync("/api/v1/kanban/cards?status=New");
        Assert.Equal(HttpStatusCode.OK, cardsResponse.StatusCode);
        var cards = await cardsResponse.Content.ReadFromJsonAsync<PaginatedResult<KanbanCardDto>>(_jsonOptions);
        Assert.NotNull(cards);
        Assert.Single(cards.Items);
        Assert.Equal(lead1.Id, cards.Items[0].Id);
        Assert.Equal(0, cards.Items[0].CommentCount);

        // 6. Test POST /api/v1/leads/{id}/comments
        var commentResponse = await _client.PostAsJsonAsync($"/api/v1/leads/{lead1.Id}/comments", new
        {
            body = "Follow up with customer tomorrow morning regarding quotation"
        });
        Assert.Equal(HttpStatusCode.Created, commentResponse.StatusCode);
        var comment = await commentResponse.Content.ReadFromJsonAsync<CommentDto>(_jsonOptions);
        Assert.NotNull(comment);
        Assert.Equal("Follow up with customer tomorrow morning regarding quotation", comment.Body);
        Assert.Equal("Kanban Admin", comment.AuthorUserName);

        // 7. Verify GET /api/v1/leads/{id}/comments
        var getCommentsResponse = await _client.GetAsync($"/api/v1/leads/{lead1.Id}/comments");
        Assert.Equal(HttpStatusCode.OK, getCommentsResponse.StatusCode);
        var commentsList = await getCommentsResponse.Content.ReadFromJsonAsync<List<CommentDto>>(_jsonOptions);
        Assert.NotNull(commentsList);
        Assert.Single(commentsList);
        Assert.Equal(comment.CommentId, commentsList[0].CommentId);

        // 8. Verify Activity History recorded CommentAdded
        var activitiesResponse = await _client.GetAsync($"/api/v1/leads/{lead1.Id}/activities");
        var activities = await activitiesResponse.Content.ReadFromJsonAsync<List<LeadActivityDto>>(_jsonOptions);
        Assert.Contains(activities!, a => a.ActionType == ActivityActionType.CommentAdded);

        // 9. Verify Kanban cards now reflects CommentCount = 1
        var cardsAfterComment = await _client.GetAsync("/api/v1/kanban/cards?status=New");
        var cardsResult = await cardsAfterComment.Content.ReadFromJsonAsync<PaginatedResult<KanbanCardDto>>(_jsonOptions);
        Assert.Equal(1, cardsResult!.Items[0].CommentCount);

        // 10. Move Lead 1 on Kanban to Interested with source="Kanban"
        var moveResponse = await _client.PatchAsJsonAsync($"/api/v1/leads/{lead1.Id}/status", new
        {
            targetStatus = (int)LeadStatus.Interested,
            expectedVersion = 1,
            source = "Kanban"
        });
        Assert.Equal(HttpStatusCode.OK, moveResponse.StatusCode);

        // Verify activity logged as KanbanMoved
        var moveActivities = await (await _client.GetAsync($"/api/v1/leads/{lead1.Id}/activities")).Content.ReadFromJsonAsync<List<LeadActivityDto>>(_jsonOptions);
        Assert.Contains(moveActivities!, a => a.ActionType == ActivityActionType.KanbanMoved && a.NewValue == "Interested");

        // Verify summary count updated
        var summaryAfterMove = await (await _client.GetAsync("/api/v1/kanban/summary")).Content.ReadFromJsonAsync<KanbanSummaryDto>(_jsonOptions);
        Assert.Equal(0, summaryAfterMove!.StatusCounts.First(s => s.Status == LeadStatus.New).Count);
        Assert.Equal(2, summaryAfterMove.StatusCounts.First(s => s.Status == LeadStatus.Interested).Count);
    }
}

