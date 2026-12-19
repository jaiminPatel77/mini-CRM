using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using ClosedXML.Excel;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Dashboard.Models;
using MiniCRM.Application.Employees.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Enums;
using Xunit;

namespace MiniCRM.IntegrationTests;

public class DashboardAndExportIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _jsonOptions = CustomWebApplicationFactory.JsonOptions;

    public DashboardAndExportIntegrationTests(CustomWebApplicationFactory factory)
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
    public async Task DashboardAndExcelExport_EndToEnd_LifecycleAndSecurity()
    {
        // 1. Login as Platform Owner and create Company A and Company B
        var platformToken = await GetTokenAsync("platform.owner@minicrm.local", "Platform@Admin123!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", platformToken);

        var codeA = "DA" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compAResp = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "Dashboard Corp A",
            CompanyCode: codeA,
            AdminFullName: "Admin A",
            AdminEmail: $"admin_{codeA.ToLower()}@corpa.local",
            AdminPassword: "Garnet-Willow-Raft-35"
        ));
        compAResp.EnsureSuccessStatusCode();

        var codeB = "DB" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var compBResp = await _client.PostAsJsonAsync("/api/v1/platform/companies", new CreateCompanyRequest(
            CompanyName: "Dashboard Corp B",
            CompanyCode: codeB,
            AdminFullName: "Admin B",
            AdminEmail: $"admin_{codeB.ToLower()}@corpb.local",
            AdminPassword: "Garnet-Willow-Raft-35"
        ));
        compBResp.EnsureSuccessStatusCode();

        // 2. Company A Admin creates an Employee
        var adminAToken = await GetTokenAsync($"admin_{codeA.ToLower()}@corpa.local", "Garnet-Willow-Raft-35");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminAToken);

        var empResp = await _client.PostAsJsonAsync("/api/v1/company/employees", new CreateEmployeeRequest(
            FullName: "Employee Dave",
            Email: $"dave_{codeA.ToLower()}@corpa.local",
            Password: "Granite-Kettle-Moss-19",
            Role: CompanyRole.Employee
        ));
        empResp.EnsureSuccessStatusCode();

        var empDaveToken = await GetTokenAsync($"dave_{codeA.ToLower()}@corpa.local", "Granite-Kettle-Moss-19");

        // 3. Admin A creates 3 leads: 1 New, 1 Interested, 1 Converted
        var lead1Resp = await _client.PostAsJsonAsync("/api/v1/leads", new CreateLeadRequest(
            CustomerName: "Customer Alpha",
            PhoneNumber: "1111111111",
            Source: LeadSource.WhatsApp,
            FirstMessage: "=cmd|' /C calc'!A0" // test formula injection in export
        ));
        lead1Resp.EnsureSuccessStatusCode();
        var lead1 = await lead1Resp.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);

        var lead2Resp = await _client.PostAsJsonAsync("/api/v1/leads", new CreateLeadRequest(
            CustomerName: "Customer Beta",
            PhoneNumber: "2222222222",
            Source: LeadSource.Manual,
            FirstMessage: "Looking for quote"
        ));
        lead2Resp.EnsureSuccessStatusCode();
        var lead2 = await lead2Resp.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);

        // Update lead2 to Interested
        await _client.PatchAsJsonAsync($"/api/v1/leads/{lead2!.Id}/status", new UpdateLeadStatusRequest(
            TargetStatus: LeadStatus.Interested,
            ExpectedVersion: lead2.Version
        ));

        var lead3Resp = await _client.PostAsJsonAsync("/api/v1/leads", new CreateLeadRequest(
            CustomerName: "Customer Gamma",
            PhoneNumber: "3333333333",
            Source: LeadSource.Manual
        ));
        lead3Resp.EnsureSuccessStatusCode();
        var lead3 = await lead3Resp.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);

        // Update lead3 to Converted
        await _client.PatchAsJsonAsync($"/api/v1/leads/{lead3!.Id}/status", new UpdateLeadStatusRequest(
            TargetStatus: LeadStatus.Converted,
            ExpectedVersion: lead3.Version
        ));

        // Company B Admin creates 1 lead in Company B
        var adminBToken = await GetTokenAsync($"admin_{codeB.ToLower()}@corpb.local", "Garnet-Willow-Raft-35");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminBToken);

        var leadBResp = await _client.PostAsJsonAsync("/api/v1/leads", new CreateLeadRequest(
            CustomerName: "Secret Company B Lead",
            PhoneNumber: "9999999999"
        ));
        leadBResp.EnsureSuccessStatusCode();
        var leadB = await leadBResp.Content.ReadFromJsonAsync<LeadDto>(_jsonOptions);

        // 4. Test Dashboard Summary as Company A Admin
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminAToken);

        var summaryResp = await _client.GetFromJsonAsync<DashboardSummaryDto>("/api/v1/dashboard/summary", _jsonOptions);
        Assert.NotNull(summaryResp);
        Assert.Equal(3, summaryResp.TotalLeads);
        Assert.Equal(1, summaryResp.NewCount);
        Assert.Equal(1, summaryResp.InterestedCount);
        Assert.Equal(1, summaryResp.ConvertedCount);
        Assert.Equal(33.3, summaryResp.ConversionRate); // 1 / 3 = 33.3%

        // Test Recent Leads & Recent Activities
        var recentLeads = await _client.GetFromJsonAsync<List<RecentLeadDto>>("/api/v1/dashboard/recent-leads?limit=5", _jsonOptions);
        Assert.NotNull(recentLeads);
        Assert.Equal(3, recentLeads.Count);

        var recentActivities = await _client.GetFromJsonAsync<List<RecentActivityDto>>("/api/v1/dashboard/recent-activities?limit=10", _jsonOptions);
        Assert.NotNull(recentActivities);
        Assert.NotEmpty(recentActivities);

        // 5. Test Employee access to Dashboard (allowed)
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", empDaveToken);
        var empSummaryResp = await _client.GetAsync("/api/v1/dashboard/summary");
        Assert.Equal(HttpStatusCode.OK, empSummaryResp.StatusCode);

        // 6. Test Employee access to Excel Export (REJECTED with 403 Forbidden - Admin only)
        var empExportResp = await _client.PostAsJsonAsync("/api/v1/leads/export", new ExportLeadsRequest(ExportScope.All));
        Assert.Equal(HttpStatusCode.Forbidden, empExportResp.StatusCode);

        // 7. Test Admin Excel Export - Scope: All
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminAToken);

        var allExportResp = await _client.PostAsJsonAsync("/api/v1/leads/export", new ExportLeadsRequest(ExportScope.All));
        Assert.Equal(HttpStatusCode.OK, allExportResp.StatusCode);
        Assert.Equal("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", allExportResp.Content.Headers.ContentType?.MediaType);

        var allBytes = await allExportResp.Content.ReadAsByteArrayAsync();
        using (var ms = new MemoryStream(allBytes))
        using (var wb = new XLWorkbook(ms))
        {
            var ws = wb.Worksheet("Leads");
            Assert.NotNull(ws);
            // Header + 3 leads = 4 rows
            Assert.Equal(4, ws.LastRowUsed()?.RowNumber());

            // Formula injection in Customer Alpha's FirstMessage must be sanitized and rendered as text, not formula
            var firstMsgCell = ws.Cell(4, 6);
            Assert.False(firstMsgCell.HasFormula);
            Assert.Equal("=cmd|' /C calc'!A0", firstMsgCell.GetString());
        }

        // 8. Test Admin Excel Export - Scope: Filtered by Status (Interested)
        var filteredExportResp = await _client.PostAsJsonAsync("/api/v1/leads/export", new ExportLeadsRequest(
            Scope: ExportScope.Filtered,
            Filter: new LeadFilterParams { Status = LeadStatus.Interested }
        ));
        Assert.Equal(HttpStatusCode.OK, filteredExportResp.StatusCode);

        var filteredBytes = await filteredExportResp.Content.ReadAsByteArrayAsync();
        using (var ms = new MemoryStream(filteredBytes))
        using (var wb = new XLWorkbook(ms))
        {
            var ws = wb.Worksheet("Leads");
            // Header + 1 filtered lead = 2 rows
            Assert.Equal(2, ws.LastRowUsed()?.RowNumber());
            Assert.Equal("Customer Beta", ws.Cell(2, 1).GetString());
        }

        // 9. Test Admin Excel Export - Scope: Selected with Cross-Tenant Isolation
        // Admin A passes lead1.Id (belongs to Company A) AND leadB.Id (belongs to Company B!)
        var selectedExportResp = await _client.PostAsJsonAsync("/api/v1/leads/export", new ExportLeadsRequest(
            Scope: ExportScope.Selected,
            SelectedLeadIds: new List<Guid> { lead1!.Id, leadB!.Id }
        ));
        Assert.Equal(HttpStatusCode.OK, selectedExportResp.StatusCode);

        var selectedBytes = await selectedExportResp.Content.ReadAsByteArrayAsync();
        using (var ms = new MemoryStream(selectedBytes))
        using (var wb = new XLWorkbook(ms))
        {
            var ws = wb.Worksheet("Leads");
            // Only lead1 should be included! leadB from Company B must NEVER be exported.
            Assert.Equal(2, ws.LastRowUsed()?.RowNumber()); // Header + 1 lead
            Assert.Equal("Customer Alpha", ws.Cell(2, 1).GetString().TrimStart('\''));
        }
    }
}
