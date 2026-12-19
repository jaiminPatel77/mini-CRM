using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using MiniCRM.Application.Comments.Models;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Dashboard.Models;
using MiniCRM.Application.Employees.Models;
using MiniCRM.Application.Kanban.Models;
using MiniCRM.Application.Leads.Models;
using MiniCRM.Domain.Enums;
using Xunit;

namespace MiniCRM.IntegrationTests;

/// <summary>
/// Verifies the role matrix end-to-end over HTTP:
///  - Employees only see / edit leads assigned to them (list, detail, status, comments, activities, kanban, dashboard).
///  - Employees cannot reassign leads; leads they create are assigned to themselves.
///  - Admin-only and Platform-only endpoints return 403 to the wrong roles.
///  - A client-supplied X-Company-Id header can no longer select a tenant.
/// </summary>
public class EmployeeScopeAndRbacIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _json = CustomWebApplicationFactory.JsonOptions;

    public EmployeeScopeAndRbacIntegrationTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
        factory.EnsureDatabaseInitialized();
    }

    private async Task<string> LoginAsync(string email, string password)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", new { email, password });
        response.EnsureSuccessStatusCode();
        var json = await response.Content.ReadFromJsonAsync<JsonElement>(_json);
        return json.GetProperty("accessToken").GetString()!;
    }

    private Task<HttpResponseMessage> SendAsync(HttpMethod method, string url, string token, object? body = null, Action<HttpRequestMessage>? configure = null)
    {
        var request = new HttpRequestMessage(method, url);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (body != null)
        {
            request.Content = JsonContent.Create(body);
        }
        configure?.Invoke(request);
        return _client.SendAsync(request);
    }

    private async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, $"{(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        return (await response.Content.ReadFromJsonAsync<T>(_json))!;
    }

    private async Task<(string PoToken, string AdminToken, string EmpAToken, string EmpBToken, Guid EmpAId, Guid EmpBId, Guid CompanyId)> ProvisionAsync()
    {
        var poToken = await LoginAsync("platform.owner@minicrm.local", "Platform@Admin123!");

        var code = "RB" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
        var adminEmail = $"admin_{code.ToLower()}@rbac.local";
        var company = await ReadAsync<CompanyDto>(await SendAsync(HttpMethod.Post, "/api/v1/platform/companies", poToken,
            new CreateCompanyRequest("RBAC Corp " + code, code, "Rbac Admin", adminEmail, "Quiet-Meadow-Falcon-58")));

        var adminToken = await LoginAsync(adminEmail, "Quiet-Meadow-Falcon-58");

        var empA = await ReadAsync<EmployeeDto>(await SendAsync(HttpMethod.Post, "/api/v1/company/employees", adminToken,
            new CreateEmployeeRequest("Emp Alpha", $"empa_{code.ToLower()}@rbac.local", "Amber-Ridge-Otter-31", CompanyRole.Employee)));
        var empB = await ReadAsync<EmployeeDto>(await SendAsync(HttpMethod.Post, "/api/v1/company/employees", adminToken,
            new CreateEmployeeRequest("Emp Beta", $"empb_{code.ToLower()}@rbac.local", "Cobalt-Fern-Glider-64", CompanyRole.Employee)));

        var empAToken = await LoginAsync($"empa_{code.ToLower()}@rbac.local", "Amber-Ridge-Otter-31");
        var empBToken = await LoginAsync($"empb_{code.ToLower()}@rbac.local", "Cobalt-Fern-Glider-64");

        return (poToken, adminToken, empAToken, empBToken, empA.UserId, empB.UserId, company.CompanyId);
    }

    [Fact]
    public async Task Employee_SeesAndEditsOnlyAssignedLeads_AdminSeesAll()
    {
        var ctx = await ProvisionAsync();
        var suffix = Random.Shared.Next(100000, 999999);

        // Admin creates: one lead for A, one for B, one unassigned.
        var leadA = await ReadAsync<LeadDto>(await SendAsync(HttpMethod.Post, "/api/v1/leads", ctx.AdminToken,
            new CreateLeadRequest("Lead For A", $"+9111{suffix}", LeadSource.Manual, ctx.EmpAId)));
        var leadB = await ReadAsync<LeadDto>(await SendAsync(HttpMethod.Post, "/api/v1/leads", ctx.AdminToken,
            new CreateLeadRequest("Lead For B", $"+9122{suffix}", LeadSource.Manual, ctx.EmpBId)));
        var unassigned = await ReadAsync<LeadDto>(await SendAsync(HttpMethod.Post, "/api/v1/leads", ctx.AdminToken,
            new CreateLeadRequest("Unassigned Lead", $"+9133{suffix}", LeadSource.Manual)));

        // Admin sees all three
        var adminList = await ReadAsync<PaginatedResult<LeadDto>>(await SendAsync(HttpMethod.Get, "/api/v1/leads?pageSize=100", ctx.AdminToken));
        Assert.Equal(3, adminList.TotalCount);

        // Employee A sees only lead A
        var empAList = await ReadAsync<PaginatedResult<LeadDto>>(await SendAsync(HttpMethod.Get, "/api/v1/leads?pageSize=100", ctx.EmpAToken));
        Assert.Equal(1, empAList.TotalCount);
        Assert.Equal(leadA.Id, Assert.Single(empAList.Items).Id);

        // ...and cannot read or mutate someone else's or an unassigned lead
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync(HttpMethod.Get, $"/api/v1/leads/{leadB.Id}", ctx.EmpAToken)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync(HttpMethod.Get, $"/api/v1/leads/{unassigned.Id}", ctx.EmpAToken)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync(HttpMethod.Patch, $"/api/v1/leads/{leadB.Id}/status", ctx.EmpAToken,
            new UpdateLeadStatusRequest(LeadStatus.Contacted, leadB.Version))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync(HttpMethod.Patch, $"/api/v1/leads/{leadB.Id}", ctx.EmpAToken,
            new { customerName = "Hijacked", phoneNumber = leadB.PhoneNumber, assignedToUserId = ctx.EmpBId, expectedVersion = leadB.Version })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync(HttpMethod.Post, $"/api/v1/leads/{leadB.Id}/comments", ctx.EmpAToken,
            new CreateCommentRequest("peek"))).StatusCode);
        Assert.Empty(await ReadAsync<List<LeadActivityDto>>(await SendAsync(HttpMethod.Get, $"/api/v1/leads/{leadB.Id}/activities", ctx.EmpAToken)));
        Assert.Empty(await ReadAsync<List<CommentDto>>(await SendAsync(HttpMethod.Get, $"/api/v1/leads/{leadB.Id}/comments", ctx.EmpAToken)));

        // Kanban + dashboard are scoped too (even when the client asks for assignedOnly=false)
        var kanban = await ReadAsync<KanbanSummaryDto>(await SendAsync(HttpMethod.Get, "/api/v1/kanban/summary", ctx.EmpAToken));
        Assert.Equal(1, kanban.TotalCount);
        var dashboard = await ReadAsync<DashboardSummaryDto>(await SendAsync(HttpMethod.Get, "/api/v1/dashboard/summary?assignedOnly=false", ctx.EmpAToken));
        Assert.Equal(1, dashboard.TotalLeads);

        // Employee A can work their own lead: status change + comment persist
        var moved = await ReadAsync<LeadDto>(await SendAsync(HttpMethod.Patch, $"/api/v1/leads/{leadA.Id}/status", ctx.EmpAToken,
            new UpdateLeadStatusRequest(LeadStatus.Interested, leadA.Version, "Kanban")));
        Assert.Equal(LeadStatus.Interested, moved.Status);
        Assert.Equal(leadA.Version + 1, moved.Version);
        Assert.Equal(HttpStatusCode.Created, (await SendAsync(HttpMethod.Post, $"/api/v1/leads/{leadA.Id}/comments", ctx.EmpAToken,
            new CreateCommentRequest("Called the customer"))).StatusCode);

        // ...but cannot reassign it (either endpoint)
        var reassign = await SendAsync(HttpMethod.Patch, $"/api/v1/leads/{leadA.Id}/assignee", ctx.EmpAToken,
            new UpdateLeadAssigneeRequest(ctx.EmpBId, moved.Version));
        Assert.Equal(HttpStatusCode.Forbidden, reassign.StatusCode);
        var reassignViaPatch = await SendAsync(HttpMethod.Patch, $"/api/v1/leads/{leadA.Id}", ctx.EmpAToken,
            new { customerName = "Lead For A", phoneNumber = leadA.PhoneNumber, assignedToUserId = ctx.EmpBId, expectedVersion = moved.Version });
        Assert.Equal(HttpStatusCode.Forbidden, reassignViaPatch.StatusCode);

        // A lead created by an Employee is assigned to that Employee and visible to them
        var created = await ReadAsync<LeadDto>(await SendAsync(HttpMethod.Post, "/api/v1/leads", ctx.EmpAToken,
            new CreateLeadRequest("Walk-in", $"+9144{suffix}")));
        Assert.Equal(ctx.EmpAId, created.AssignedToUserId);

        // Duplicate phone owned by a colleague -> clean 400 (not a 500 from the unique index)
        var duplicate = await SendAsync(HttpMethod.Post, "/api/v1/leads", ctx.EmpAToken,
            new CreateLeadRequest("Dup", leadB.PhoneNumber));
        Assert.Equal(HttpStatusCode.BadRequest, duplicate.StatusCode);

        // Admin can still see everything, including the employee-created lead
        var adminAfter = await ReadAsync<PaginatedResult<LeadDto>>(await SendAsync(HttpMethod.Get, "/api/v1/leads?pageSize=100", ctx.AdminToken));
        Assert.Equal(4, adminAfter.TotalCount);
    }

    [Fact]
    public async Task RoleMatrix_ForbiddenEndpoints_Return403()
    {
        var ctx = await ProvisionAsync();

        // Employee: admin-only and platform-only endpoints
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Post, "/api/v1/company/employees", ctx.EmpAToken,
            new CreateEmployeeRequest("X", "x_" + Guid.NewGuid().ToString("N")[..6] + "@rbac.local", "Nimbus-Clover-Atlas-90", CompanyRole.Employee))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Post, "/api/v1/leads/export", ctx.EmpAToken,
            new ExportLeadsRequest(ExportScope.All))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Post, "/api/v1/whatsapp/accounts", ctx.EmpAToken,
            new { phoneNumberId = "1", wabaId = "1", displayName = "x", displayPhoneNumber = "1" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Put, "/api/v1/company/profile", ctx.EmpAToken,
            new UpdateCompanyProfileRequest("Renamed"))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Get, "/api/v1/platform/companies", ctx.EmpAToken)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Get, "/api/v1/platform/dashboard/summary", ctx.EmpAToken)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Get, "/api/v1/platform/announcements", ctx.EmpAToken)).StatusCode);

        // Company Admin: platform-only endpoints
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Get, "/api/v1/platform/companies", ctx.AdminToken)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Get, "/api/v1/platform/announcements", ctx.AdminToken)).StatusCode);

        // Platform Owner: company-scoped admin endpoints (no tenant -> would bypass tenant filters)
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Post, "/api/v1/leads/export", ctx.PoToken,
            new ExportLeadsRequest(ExportScope.All))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Put, "/api/v1/company/profile", ctx.PoToken,
            new UpdateCompanyProfileRequest("Renamed"))).StatusCode);

        // X-Company-Id header can no longer select a tenant for a Platform Owner token
        var spoofed = await SendAsync(HttpMethod.Post, "/api/v1/leads/export", ctx.PoToken, new ExportLeadsRequest(ExportScope.All),
            r => r.Headers.Add("X-Company-Id", ctx.CompanyId.ToString()));
        Assert.Equal(HttpStatusCode.Forbidden, spoofed.StatusCode);

        // Password policy: password equal to the email is rejected
        var email = "weak_" + Guid.NewGuid().ToString("N")[..6] + "@rbac.local";
        var weak = await SendAsync(HttpMethod.Post, "/api/v1/company/employees", ctx.AdminToken,
            new CreateEmployeeRequest("Weak", email, email, CompanyRole.Employee));
        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);
    }
}
