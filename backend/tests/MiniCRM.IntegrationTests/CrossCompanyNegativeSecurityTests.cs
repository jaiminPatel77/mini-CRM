using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Employees.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Application.WhatsApp.Models;
using MiniCRM.Domain.Enums;
using Xunit;

namespace MiniCRM.IntegrationTests;

public class CrossCompanyNegativeSecurityTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _jsonOptions = CustomWebApplicationFactory.JsonOptions;

    public CrossCompanyNegativeSecurityTests(CustomWebApplicationFactory factory)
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
    public async Task CrossCompany_ExhaustiveNegativeSecurityMatrix_BlocksAllUnauthorizedAccess()
    {
        // 1. Provision Company Alpha and Company Beta via Platform Owner
        var platformToken = await GetTokenAsync("platform.owner@minicrm.local", "Platform@Admin123!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", platformToken);

        var codeAlpha = "QA" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compAlphaResp = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "Company Alpha Inc",
            CompanyCode: codeAlpha,
            AdminFullName: "Alpha Admin",
            AdminEmail: $"admin_{codeAlpha.ToLower()}@alpha.local",
            AdminPassword: "Willow-Ember-Comet-45"
        ));
        compAlphaResp.EnsureSuccessStatusCode();

        var codeBeta = "QB" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compBetaResp = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "Company Beta LLC",
            CompanyCode: codeBeta,
            AdminFullName: "Beta Admin",
            AdminEmail: $"admin_{codeBeta.ToLower()}@beta.local",
            AdminPassword: "Saffron-Tide-Cactus-27"
        ));
        compBetaResp.EnsureSuccessStatusCode();

        // 2. Company Alpha creates an Employee (Alice)
        var alphaAdminToken = await GetTokenAsync($"admin_{codeAlpha.ToLower()}@alpha.local", "Willow-Ember-Comet-45");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", alphaAdminToken);

        var empAliceResp = await _client.PostAsJsonAsync("/api/v1/company/employees", new CreateEmployeeRequest(
            FullName: "Alice Alpha",
            Email: $"alice_{codeAlpha.ToLower()}@alpha.local",
            Password: "Maple-Drift-Lynx-72",
            Role: CompanyRole.Employee
        ));
        empAliceResp.EnsureSuccessStatusCode();
        var empAliceToken = await GetTokenAsync($"alice_{codeAlpha.ToLower()}@alpha.local", "Maple-Drift-Lynx-72");

        // 3. Company Beta creates an Employee (Bob) and a private Lead
        var betaAdminToken = await GetTokenAsync($"admin_{codeBeta.ToLower()}@beta.local", "Saffron-Tide-Cactus-27");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", betaAdminToken);

        var empBobResp = await _client.PostAsJsonAsync("/api/v1/company/employees", new CreateEmployeeRequest(
            FullName: "Bob Beta",
            Email: $"bob_{codeBeta.ToLower()}@beta.local",
            Password: "Thistle-Orbit-Canyon-38",
            Role: CompanyRole.Employee
        ));
        empBobResp.EnsureSuccessStatusCode();
        var empBob = await empBobResp.Content.ReadFromJsonAsync<EmployeeDto>(_jsonOptions);

        var betaLeadResp = await _client.PostAsJsonAsync("/api/v1/leads", new CreateLeadRequest(
            CustomerName: "Confidential Beta Client",
            PhoneNumber: "+15559998888",
            Source: LeadSource.WhatsApp,
            FirstMessage: "Secret business inquiry for Company Beta"
        ));
        betaLeadResp.EnsureSuccessStatusCode();
        var betaLead = await betaLeadResp.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);
        Assert.NotNull(betaLead);

        // Beta Admin adds a confidential internal comment to betaLead
        var betaCommentResp = await _client.PostAsJsonAsync($"/api/v1/leads/{betaLead.Id}/comments", new CreateCommentRequest(
            Body: "Beta internal financial note: budget approved $50,000."
        ));
        betaCommentResp.EnsureSuccessStatusCode();

        // Beta Admin registers a WhatsApp Account
        var betaPhoneId = "phone_beta_" + Guid.NewGuid().ToString("N")[..6];
        var betaWaResp = await _client.PostAsJsonAsync("/api/v1/whatsapp/accounts", new RegisterWhatsAppAccountRequest(
            PhoneNumberId: betaPhoneId,
            WabaId: "waba_beta_1",
            DisplayName: "Beta Support",
            DisplayPhoneNumber: "+15550001111"
        ));
        betaWaResp.EnsureSuccessStatusCode();

        // =========================================================================
        // ATTACK VECTOR 1: Alpha Admin & Alpha Employee attempting to GET Beta Lead
        // =========================================================================
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", alphaAdminToken);
        var getBetaLeadByAlphaAdmin = await _client.GetAsync($"/api/v1/leads/{betaLead.Id}");
        Assert.Equal(HttpStatusCode.NotFound, getBetaLeadByAlphaAdmin.StatusCode);

        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", empAliceToken);
        var getBetaLeadByAlphaEmp = await _client.GetAsync($"/api/v1/leads/{betaLead.Id}");
        Assert.Equal(HttpStatusCode.NotFound, getBetaLeadByAlphaEmp.StatusCode);

        // =========================================================================
        // ATTACK VECTOR 2: Alpha Admin attempting to PATCH Beta Lead Details & Status
        // =========================================================================
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", alphaAdminToken);
        var patchBetaLead = await _client.PatchAsJsonAsync($"/api/v1/leads/{betaLead.Id}", new UpdateLeadRequest(
            CustomerName: "Hacked Customer Name",
            PhoneNumber: "+1000000000",
            AssignedToUserId: null,
            ExpectedVersion: betaLead.Version
        ));
        Assert.Equal(HttpStatusCode.NotFound, patchBetaLead.StatusCode);

        var patchBetaStatus = await _client.PatchAsJsonAsync($"/api/v1/leads/{betaLead.Id}/status", new UpdateLeadStatusRequest(
            TargetStatus: LeadStatus.Converted,
            ExpectedVersion: betaLead.Version
        ));
        Assert.Equal(HttpStatusCode.NotFound, patchBetaStatus.StatusCode);

        // =========================================================================
        // ATTACK VECTOR 3: Alpha Admin attempting to READ or ADD Beta Comments
        // =========================================================================
        var getBetaComments = await _client.GetAsync($"/api/v1/leads/{betaLead.Id}/comments");
        // Must either be 404 or return empty list without leaking Beta comments
        if (getBetaComments.IsSuccessStatusCode)
        {
            var comments = await getBetaComments.Content.ReadFromJsonAsync<List<CommentDto>>(_jsonOptions);
            Assert.Empty(comments!);
        }
        else
        {
            Assert.Equal(HttpStatusCode.NotFound, getBetaComments.StatusCode);
        }

        var addCommentToBeta = await _client.PostAsJsonAsync($"/api/v1/leads/{betaLead.Id}/comments", new CreateCommentRequest(
            Body: "Intruder comment from Alpha"
        ));
        Assert.True(addCommentToBeta.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.BadRequest);

        // =========================================================================
        // ATTACK VECTOR 4: Alpha Admin attempting to READ Beta Lead Activities & Messages
        // =========================================================================
        var getBetaActivities = await _client.GetAsync($"/api/v1/leads/{betaLead.Id}/activities");
        if (getBetaActivities.IsSuccessStatusCode)
        {
            var activities = await getBetaActivities.Content.ReadFromJsonAsync<List<LeadActivityDto>>(_jsonOptions);
            Assert.Empty(activities!);
        }
        else
        {
            Assert.Equal(HttpStatusCode.NotFound, getBetaActivities.StatusCode);
        }

        var getBetaMessages = await _client.GetAsync($"/api/v1/leads/{betaLead.Id}/messages");
        if (getBetaMessages.IsSuccessStatusCode)
        {
            var messages = await getBetaMessages.Content.ReadFromJsonAsync<List<MessageDto>>(_jsonOptions);
            Assert.Empty(messages!);
        }
        else
        {
            Assert.Equal(HttpStatusCode.NotFound, getBetaMessages.StatusCode);
        }

        // =========================================================================
        // ATTACK VECTOR 5: Alpha Admin attempting to Manage Beta Employee
        // =========================================================================
        Assert.NotNull(empBob);
        var toggleBetaEmp = await _client.PatchAsJsonAsync($"/api/v1/company/employees/{empBob.UserId}/status", new
        {
            isActive = false
        });
        Assert.Equal(HttpStatusCode.NotFound, toggleBetaEmp.StatusCode);

        // =========================================================================
        // ATTACK VECTOR 6: Alpha Admin attempting to query WhatsApp Accounts
        // =========================================================================
        var alphaWaAccounts = await _client.GetFromJsonAsync<List<WhatsAppAccountDto>>("/api/v1/whatsapp/accounts", _jsonOptions);
        Assert.NotNull(alphaWaAccounts);
        Assert.DoesNotContain(alphaWaAccounts, a => a.PhoneNumberId == betaPhoneId);

        // =========================================================================
        // ATTACK VECTOR 7: Alpha Admin attempting Platform Owner endpoints (403 Forbidden)
        // =========================================================================
        var maliciousCreateComp = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "Malicious Rogue Corp",
            CompanyCode: "ROGUE",
            AdminFullName: "Rogue",
            AdminEmail: "rogue@rogue.local",
            AdminPassword: "Password123!"
        ));
        Assert.Equal(HttpStatusCode.Forbidden, maliciousCreateComp.StatusCode);

        // =========================================================================
        // VERIFY INTEGRITY: Beta Lead was NOT altered
        // =========================================================================
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", betaAdminToken);
        var pristineBetaLead = await _client.GetFromJsonAsync<LeadDto>($"/api/v1/leads/{betaLead.Id}", _jsonOptions);
        Assert.NotNull(pristineBetaLead);
        Assert.Equal("Confidential Beta Client", pristineBetaLead.CustomerName);
        Assert.Equal(LeadStatus.New, pristineBetaLead.Status);
        Assert.Equal(betaLead.Version, pristineBetaLead.Version);
    }
}
