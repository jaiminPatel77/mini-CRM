using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using MiniCRM.Application.Auth.Models;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Employees.Models;
using MiniCRM.Domain.Enums;
using Xunit;

namespace MiniCRM.IntegrationTests;

public class AuthIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _jsonOptions = CustomWebApplicationFactory.JsonOptions;

    public AuthIntegrationTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
        factory.EnsureDatabaseInitialized();
    }

    [Fact]
    public async Task PlatformOwner_Login_SucceedsAndReturnsTokens()
    {
        var loginResponse = await _client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email = "platform.owner@minicrm.local",
            password = "Platform@Admin123!"
        });

        Assert.Equal(HttpStatusCode.OK, loginResponse.StatusCode);

        var content = await loginResponse.Content.ReadFromJsonAsync<JsonElement>(_jsonOptions);
        var accessToken = content.GetProperty("accessToken").GetString();
        var refreshToken = content.GetProperty("refreshToken").GetString();
        var role = content.GetProperty("user").GetProperty("role").GetString();

        Assert.False(string.IsNullOrWhiteSpace(accessToken));
        Assert.False(string.IsNullOrWhiteSpace(refreshToken));
        Assert.Equal("PlatformOwner", role);
    }

    [Fact]
    public async Task Login_WithInvalidPassword_Returns401()
    {
        var loginResponse = await _client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email = "platform.owner@minicrm.local",
            password = "WrongPassword999!"
        });

        Assert.Equal(HttpStatusCode.Unauthorized, loginResponse.StatusCode);
    }

    [Fact]
    public async Task FullAuthFlow_ProvisionCompany_EmployeeManagement_TokenRotation_And_ReuseRevocation()
    {
        // 1. Login as PlatformOwner
        var poLogin = await _client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email = "platform.owner@minicrm.local",
            password = "Platform@Admin123!"
        });
        var poJson = await poLogin.Content.ReadFromJsonAsync<JsonElement>(_jsonOptions);
        var poToken = poJson.GetProperty("accessToken").GetString();

        // 2. PlatformOwner provisions a new company
        var uniqueCode = "ACME" + Guid.NewGuid().ToString("N")[..4].ToUpperInvariant();
        var provisionRequest = new HttpRequestMessage(HttpMethod.Post, "/api/v1/platform/companies")
        {
            Content = JsonContent.Create(new CreateCompanyRequest(
                CompanyName: "Acme Logistics",
                CompanyCode: uniqueCode,
                AdminFullName: "Acme Admin",
                AdminEmail: $"admin_{uniqueCode.ToLower()}@acme.com",
                AdminPassword: "Slate-Bramble-Nova-81"
            ))
        };
        provisionRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", poToken);

        var provisionResponse = await _client.SendAsync(provisionRequest);
        Assert.Equal(HttpStatusCode.Created, provisionResponse.StatusCode);

        // 3. Login as the newly created Company Admin
        var adminLogin = await _client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email = $"admin_{uniqueCode.ToLower()}@acme.com",
            password = "Slate-Bramble-Nova-81"
        });
        Assert.Equal(HttpStatusCode.OK, adminLogin.StatusCode);

        var adminJson = await adminLogin.Content.ReadFromJsonAsync<JsonElement>(_jsonOptions);
        var adminToken = adminJson.GetProperty("accessToken").GetString();
        var adminCompanyId = adminJson.GetProperty("user").GetProperty("companyId").GetString();

        Assert.NotNull(adminCompanyId);
        Assert.Equal("CompanyAdmin", adminJson.GetProperty("user").GetProperty("role").GetString());

        // 4. Company Admin creates an Employee
        var employeeEmail = $"emp_{uniqueCode.ToLower()}@acme.com";
        var createEmpReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/company/employees")
        {
            Content = JsonContent.Create(new CreateEmployeeRequest(
                FullName: "Jane Employee",
                Email: employeeEmail,
                Password: "Fennel-Quarry-Lark-64",
                Role: CompanyRole.Employee
            ))
        };
        createEmpReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        var createEmpRes = await _client.SendAsync(createEmpReq);
        Assert.Equal(HttpStatusCode.Created, createEmpRes.StatusCode);

        var empData = await createEmpRes.Content.ReadFromJsonAsync<EmployeeDto>(_jsonOptions);
        var employeeUserId = empData!.UserId;

        // 5. Employee logs in
        var empLogin = await _client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email = employeeEmail,
            password = "Fennel-Quarry-Lark-64"
        });
        Assert.Equal(HttpStatusCode.OK, empLogin.StatusCode);

        var empJson = await empLogin.Content.ReadFromJsonAsync<JsonElement>(_jsonOptions);
        var empToken = empJson.GetProperty("accessToken").GetString();
        var empRefreshToken = empJson.GetProperty("refreshToken").GetString();

        Assert.Equal("Employee", empJson.GetProperty("user").GetProperty("role").GetString());

        // 6. Employee tries to access admin-only endpoint (e.g. creating employee) -> must receive 403 Forbidden
        var forbiddenReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/company/employees")
        {
            Content = JsonContent.Create(new
            {
                email = "unauthorized@test.com",
                fullName = "Unauthorized Employee",
                password = "Pewter-Sparrow-Mesa-12"
            })
        };
        forbiddenReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", empToken);
        var forbiddenRes = await _client.SendAsync(forbiddenReq);
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenRes.StatusCode);

        // 7. Employee calls /api/v1/auth/refresh -> rotates refresh token
        var refreshRes = await _client.PostAsJsonAsync("/api/v1/auth/refresh", new
        {
            refreshToken = empRefreshToken
        });
        Assert.Equal(HttpStatusCode.OK, refreshRes.StatusCode);

        var refreshedJson = await refreshRes.Content.ReadFromJsonAsync<JsonElement>(_jsonOptions);
        var newAccessToken = refreshedJson.GetProperty("accessToken").GetString();
        var newRefreshToken = refreshedJson.GetProperty("refreshToken").GetString();

        Assert.NotEqual(empRefreshToken, newRefreshToken);
        Assert.False(string.IsNullOrWhiteSpace(newAccessToken));

        // 8. Attacker attempts to REUSE the old empRefreshToken -> Reuse detection triggers!
        var replayRes = await _client.PostAsJsonAsync("/api/v1/auth/refresh", new
        {
            refreshToken = empRefreshToken
        });
        Assert.Equal(HttpStatusCode.Unauthorized, replayRes.StatusCode);

        // 9. Since reuse was detected, the newRefreshToken was also revoked as part of the compromised token family!
        var invalidatedRes = await _client.PostAsJsonAsync("/api/v1/auth/refresh", new
        {
            refreshToken = newRefreshToken
        });
        Assert.Equal(HttpStatusCode.Unauthorized, invalidatedRes.StatusCode);

        // 10. Admin deactivates Employee
        var deactivateReq = new HttpRequestMessage(HttpMethod.Patch, $"/api/v1/company/employees/{employeeUserId}/status")
        {
            Content = JsonContent.Create(new UpdateEmployeeStatusRequest(IsActive: false))
        };
        deactivateReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);

        var deactivateRes = await _client.SendAsync(deactivateReq);
        Assert.Equal(HttpStatusCode.OK, deactivateRes.StatusCode);

        // 11. Deactivated employee cannot log in
        var deactLoginRes = await _client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email = employeeEmail,
            password = "Fennel-Quarry-Lark-64"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, deactLoginRes.StatusCode);
    }

    [Fact]
    public void Startup_MissingJwtSigningKey_ThrowsInvalidOperationException()
    {
        using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Jwt:SigningKey", "");
            builder.UseSetting("Jwt:Key", "");
        });

        var ex = Assert.ThrowsAny<Exception>(() => factory.CreateClient());
        Assert.Contains("JWT signing key is not configured", ex.ToString());
    }

    [Fact]
    public void Startup_WeakJwtSigningKey_ThrowsInvalidOperationException()
    {
        using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Jwt:SigningKey", "too-short-key-under-32-chars");
            builder.UseSetting("Jwt:Key", "");
        });

        var ex = Assert.ThrowsAny<Exception>(() => factory.CreateClient());
        Assert.Contains("too weak", ex.ToString());
    }
}
