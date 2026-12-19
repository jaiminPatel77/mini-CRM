using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Companies.Models;
using MiniCRM.Application.Employees.Models;
using MiniCRM.Domain.Enums;
using MiniCRM.Infrastructure.Data;
using Xunit;

namespace MiniCRM.IntegrationTests;

/// <summary>
/// End-to-end over HTTP: change password, sign-out everywhere, login lockout and enumeration resistance,
/// administrator resets with forced change, Platform Owner resets, last sign-in notice and the audit trail.
/// Every account here belongs to a disposable TEST-* company created by the test itself.
/// </summary>
public class PasswordSecurityIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private const string GenericLoginError =
        "Invalid email or password. After several failed attempts, sign-in is paused for a few minutes.";

    private readonly CustomWebApplicationFactory _factory;
    private readonly HttpClient _client;
    private readonly JsonSerializerOptions _json = CustomWebApplicationFactory.JsonOptions;

    public PasswordSecurityIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
        factory.EnsureDatabaseInitialized();
    }

    private sealed record Session(string AccessToken, string RefreshToken, JsonElement User);

    private sealed record Tenant(Guid CompanyId, string PoToken, string AdminEmail, string AdminPassword, Session Admin,
        Guid EmployeeId, string EmployeeEmail, string EmployeePassword);

    private Task<HttpResponseMessage> PostLoginAsync(string email, string password) =>
        _client.PostAsJsonAsync("/api/v1/auth/login", new { email, password });

    private async Task<Session> LoginAsync(string email, string password)
    {
        var response = await PostLoginAsync(email, password);
        Assert.True(response.IsSuccessStatusCode, $"login {(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        return await ReadSessionAsync(response);
    }

    private async Task<Session> ReadSessionAsync(HttpResponseMessage response)
    {
        var json = await response.Content.ReadFromJsonAsync<JsonElement>(_json);
        return new Session(json.GetProperty("accessToken").GetString()!, json.GetProperty("refreshToken").GetString()!,
            json.GetProperty("user"));
    }

    private Task<HttpResponseMessage> SendAsync(HttpMethod method, string url, string token, object? body = null)
    {
        var request = new HttpRequestMessage(method, url);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (body != null)
        {
            request.Content = JsonContent.Create(body);
        }
        return _client.SendAsync(request);
    }

    private async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, $"{(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        return (await response.Content.ReadFromJsonAsync<T>(_json))!;
    }

    private static async Task<string> DetailAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("detail").GetString()!;

    /// <summary>A Platform Owner token issued directly, so this file does not need that account's password.</summary>
    private async Task<string> CreatePlatformOwnerTokenAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();
        var owner = await db.Users.IgnoreQueryFilters().AsNoTracking().FirstAsync(u => u.IsPlatformOwner);
        return scope.ServiceProvider.GetRequiredService<IJwtTokenService>()
            .GenerateAccessToken(owner, null, null, "PlatformOwner");
    }

    private async Task<Tenant> ProvisionAsync()
    {
        var poToken = await CreatePlatformOwnerTokenAsync();

        var code = "TEST" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
        var adminEmail = $"admin_{code.ToLower()}@pwtest.local";
        const string adminPassword = "Juniper-Copper-Atlas-19";
        var company = await ReadAsync<CompanyDto>(await SendAsync(HttpMethod.Post, "/api/v1/platform/companies", poToken,
            new CreateCompanyRequest("TEST Pw " + code, code, "Pw Admin", adminEmail, adminPassword)));
        var admin = await LoginAsync(adminEmail, adminPassword);

        var employeeEmail = $"emp_{code.ToLower()}@pwtest.local";
        const string employeePassword = "Marble-Tundra-Kite-46";
        var employee = await ReadAsync<EmployeeDto>(await SendAsync(HttpMethod.Post, "/api/v1/company/employees", admin.AccessToken,
            new CreateEmployeeRequest("Pw Employee", employeeEmail, employeePassword, CompanyRole.Employee)));

        return new Tenant(company.CompanyId, poToken, adminEmail, adminPassword, admin,
            employee.UserId, employeeEmail, employeePassword);
    }

    [Fact]
    public async Task ChangePassword_ValidatesInput_SignsOutEverywhere_AndKeepsThisDeviceSignedIn()
    {
        var t = await ProvisionAsync();
        var laptop = await LoginAsync(t.EmployeeEmail, t.EmployeePassword);
        var phone = await LoginAsync(t.EmployeeEmail, t.EmployeePassword);
        const string newPassword = "Saffron-Glacier-Wren-73";

        // Unauthenticated: 401
        Assert.Equal(HttpStatusCode.Unauthorized, (await _client.PostAsJsonAsync("/api/v1/auth/change-password",
            new { currentPassword = t.EmployeePassword, newPassword })).StatusCode);

        // Wrong current password, weak new password, unchanged password: 400 with a useful message, nothing changes
        var wrong = await SendAsync(HttpMethod.Post, "/api/v1/auth/change-password", laptop.AccessToken,
            new { currentPassword = "Not-The-Right-One-11", newPassword });
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
        Assert.Equal("Your current password is incorrect.", await DetailAsync(wrong));

        var weak = await SendAsync(HttpMethod.Post, "/api/v1/auth/change-password", laptop.AccessToken,
            new { currentPassword = t.EmployeePassword, newPassword = "Password@2026" });
        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);
        Assert.Contains("common word", await DetailAsync(weak));

        var same = await SendAsync(HttpMethod.Post, "/api/v1/auth/change-password", laptop.AccessToken,
            new { currentPassword = t.EmployeePassword, newPassword = t.EmployeePassword });
        Assert.Equal(HttpStatusCode.BadRequest, same.StatusCode);
        Assert.Contains("different", await DetailAsync(same));

        Assert.Equal(HttpStatusCode.OK, (await SendAsync(HttpMethod.Get, "/api/v1/auth/me", phone.AccessToken)).StatusCode);

        // Success
        var ok = await SendAsync(HttpMethod.Post, "/api/v1/auth/change-password", laptop.AccessToken,
            new { currentPassword = t.EmployeePassword, newPassword });
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        Assert.Equal("no-store", ok.Headers.CacheControl?.ToString());
        var fresh = await ReadSessionAsync(ok);
        Assert.Equal("Employee", fresh.User.GetProperty("role").GetString());

        // Every earlier session is dead immediately: access tokens and refresh tokens, on both devices
        Assert.Equal(HttpStatusCode.Unauthorized, (await SendAsync(HttpMethod.Get, "/api/v1/auth/me", phone.AccessToken)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SendAsync(HttpMethod.Get, "/api/v1/leads", laptop.AccessToken)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await _client.PostAsJsonAsync("/api/v1/auth/refresh", new { refreshToken = phone.RefreshToken })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await _client.PostAsJsonAsync("/api/v1/auth/refresh", new { refreshToken = laptop.RefreshToken })).StatusCode);

        // The session returned by the change works, and so does its refresh token
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(HttpMethod.Get, "/api/v1/leads", fresh.AccessToken)).StatusCode);
        var refreshed = await _client.PostAsJsonAsync("/api/v1/auth/refresh", new { refreshToken = fresh.RefreshToken });
        Assert.Equal(HttpStatusCode.OK, refreshed.StatusCode);

        // Old password no longer signs in; the new one does
        Assert.Equal(HttpStatusCode.Unauthorized, (await PostLoginAsync(t.EmployeeEmail, t.EmployeePassword)).StatusCode);
        await LoginAsync(t.EmployeeEmail, newPassword);

        // Audit trail: one failed attempt and one change, and no password text anywhere in it
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();
        var events = await db.SecurityAuditEvents.Where(e => e.UserId == t.EmployeeId).ToListAsync();
        Assert.Contains(events, e => e.EventType == SecurityEventType.PasswordChanged);
        Assert.Contains(events, e => e.EventType == SecurityEventType.PasswordChangeFailed);
        Assert.DoesNotContain(events, e =>
            (e.Details ?? string.Empty).Contains(newPassword) || (e.Details ?? string.Empty).Contains(t.EmployeePassword));
    }

    [Fact]
    public async Task Login_GivesOneGenericAnswer_AndPausesAnAccountAfterRepeatedFailures()
    {
        var t = await ProvisionAsync();

        // Unknown email and wrong password are indistinguishable
        var unknown = await PostLoginAsync($"nobody_{Guid.NewGuid():N}@pwtest.local", "Whatever-Value-123");
        Assert.Equal(HttpStatusCode.Unauthorized, unknown.StatusCode);
        Assert.Equal(GenericLoginError, await DetailAsync(unknown));

        for (var i = 0; i < 5; i++)
        {
            var failed = await PostLoginAsync(t.EmployeeEmail, $"Wrong-Guess-Number-{i}");
            Assert.Equal(HttpStatusCode.Unauthorized, failed.StatusCode);
            Assert.Equal(GenericLoginError, await DetailAsync(failed));
        }

        // Paused: even the correct password is refused, with the same answer
        var blocked = await PostLoginAsync(t.EmployeeEmail, t.EmployeePassword);
        Assert.Equal(HttpStatusCode.Unauthorized, blocked.StatusCode);
        Assert.Equal(GenericLoginError, await DetailAsync(blocked));

        // Other accounts are unaffected
        await LoginAsync(t.AdminEmail, t.AdminPassword);

        // Once the pause ends, the correct password works and the counter resets
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();
            var user = await db.Users.IgnoreQueryFilters().FirstAsync(u => u.UserId == t.EmployeeId);
            Assert.Equal(5, user.FailedLoginCount);
            Assert.NotNull(user.LockoutEndUtc);
            user.LockoutEndUtc = DateTime.UtcNow.AddSeconds(-1);
            await db.SaveChangesAsync();

            var events = await db.SecurityAuditEvents.Where(e => e.UserId == t.EmployeeId).Select(e => e.EventType).ToListAsync();
            Assert.Contains(SecurityEventType.AccountLockedOut, events);
            Assert.Contains(SecurityEventType.LoginBlockedLockedOut, events);
        }

        await LoginAsync(t.EmployeeEmail, t.EmployeePassword);
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();
            var user = await db.Users.IgnoreQueryFilters().AsNoTracking().FirstAsync(u => u.UserId == t.EmployeeId);
            Assert.Equal(0, user.FailedLoginCount);
            Assert.Null(user.LockoutEndUtc);
        }
    }

    [Fact]
    public async Task Login_ReportsThePreviousSuccessfulSignIn()
    {
        var t = await ProvisionAsync();
        var first = await LoginAsync(t.EmployeeEmail, t.EmployeePassword);
        Assert.Equal(JsonValueKind.Null, first.User.GetProperty("lastSignInAt").ValueKind);

        var second = await LoginAsync(t.EmployeeEmail, t.EmployeePassword);
        Assert.Equal(JsonValueKind.String, second.User.GetProperty("lastSignInAt").ValueKind);
        Assert.False(second.User.GetProperty("mustChangePassword").GetBoolean());
    }

    [Fact]
    public async Task AdminReset_IssuesTemporaryPassword_ForcesChange_AndIsTenantScoped()
    {
        var t = await ProvisionAsync();
        var other = await ProvisionAsync();
        var employeeSession = await LoginAsync(t.EmployeeEmail, t.EmployeePassword);

        // Who may reset whom
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Post,
            $"/api/v1/company/employees/{t.EmployeeId}/reset-password", employeeSession.AccessToken)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync(HttpMethod.Post,
            $"/api/v1/company/employees/{other.EmployeeId}/reset-password", t.Admin.AccessToken)).StatusCode);
        var adminId = Guid.Parse(t.Admin.User.GetProperty("userId").GetString()!);
        Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync(HttpMethod.Post,
            $"/api/v1/company/employees/{adminId}/reset-password", t.Admin.AccessToken)).StatusCode);

        // Reset
        var reset = await SendAsync(HttpMethod.Post, $"/api/v1/company/employees/{t.EmployeeId}/reset-password", t.Admin.AccessToken);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        Assert.Equal("no-store", reset.Headers.CacheControl?.ToString());
        var temporary = (await reset.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("temporaryPassword").GetString()!;
        Assert.Equal(23, temporary.Length);

        // The employee is signed out everywhere, and the old password is gone
        Assert.Equal(HttpStatusCode.Unauthorized, (await SendAsync(HttpMethod.Get, "/api/v1/auth/me", employeeSession.AccessToken)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await PostLoginAsync(t.EmployeeEmail, t.EmployeePassword)).StatusCode);

        // Signing in with the temporary password only allows choosing a new one
        var temp = await LoginAsync(t.EmployeeEmail, temporary);
        Assert.True(temp.User.GetProperty("mustChangePassword").GetBoolean());
        var blocked = await SendAsync(HttpMethod.Get, "/api/v1/leads", temp.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, blocked.StatusCode);
        Assert.Equal("password_change_required", (await blocked.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(HttpMethod.Get, "/api/v1/auth/me", temp.AccessToken)).StatusCode);
        var refreshedTemp = await ReadSessionAsync(await _client.PostAsJsonAsync("/api/v1/auth/refresh", new { refreshToken = temp.RefreshToken }));
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Get, "/api/v1/leads", refreshedTemp.AccessToken)).StatusCode);

        var changed = await SendAsync(HttpMethod.Post, "/api/v1/auth/change-password", refreshedTemp.AccessToken,
            new { currentPassword = temporary, newPassword = "Orchid-Basalt-Yonder-28" });
        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
        var normal = await ReadSessionAsync(changed);
        Assert.False(normal.User.GetProperty("mustChangePassword").GetBoolean());
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(HttpMethod.Get, "/api/v1/leads", normal.AccessToken)).StatusCode);

        // The temporary password was one-time
        Assert.Equal(HttpStatusCode.Unauthorized, (await PostLoginAsync(t.EmployeeEmail, temporary)).StatusCode);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();
        var audit = await db.SecurityAuditEvents
            .Where(e => e.UserId == t.EmployeeId && e.EventType == SecurityEventType.PasswordResetByAdmin)
            .SingleAsync();
        Assert.Equal(adminId, audit.ActorUserId);
        Assert.Equal(t.CompanyId, audit.CompanyId);
        Assert.DoesNotContain(temporary, audit.Details ?? string.Empty);
    }

    [Fact]
    public async Task PlatformOwner_CanListAndResetCompanyAdmins_ButCompanyAdminsCannotUseThoseEndpoints()
    {
        var t = await ProvisionAsync();
        var adminId = Guid.Parse(t.Admin.User.GetProperty("userId").GetString()!);

        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Get,
            $"/api/v1/platform/companies/{t.CompanyId}/admins", t.Admin.AccessToken)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Post,
            $"/api/v1/platform/companies/{t.CompanyId}/admins/{adminId}/reset-password", t.Admin.AccessToken)).StatusCode);

        var admins = await ReadAsync<List<JsonElement>>(await SendAsync(HttpMethod.Get,
            $"/api/v1/platform/companies/{t.CompanyId}/admins", t.PoToken));
        Assert.Equal(adminId, Guid.Parse(Assert.Single(admins).GetProperty("userId").GetString()!));

        // Only administrators of that company can be reset this way
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync(HttpMethod.Post,
            $"/api/v1/platform/companies/{t.CompanyId}/admins/{t.EmployeeId}/reset-password", t.PoToken)).StatusCode);

        var reset = await SendAsync(HttpMethod.Post,
            $"/api/v1/platform/companies/{t.CompanyId}/admins/{adminId}/reset-password", t.PoToken);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        var temporary = (await reset.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("temporaryPassword").GetString()!;

        Assert.Equal(HttpStatusCode.Unauthorized, (await SendAsync(HttpMethod.Get, "/api/v1/auth/me", t.Admin.AccessToken)).StatusCode);
        var temp = await LoginAsync(t.AdminEmail, temporary);
        Assert.True(temp.User.GetProperty("mustChangePassword").GetBoolean());
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Get, "/api/v1/company/employees", temp.AccessToken)).StatusCode);
    }

    [Fact]
    public async Task DeactivatingAnEmployee_EndsTheirCurrentSessionImmediately()
    {
        var t = await ProvisionAsync();
        var employee = await LoginAsync(t.EmployeeEmail, t.EmployeePassword);
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(HttpMethod.Get, "/api/v1/leads", employee.AccessToken)).StatusCode);

        var deactivate = await SendAsync(HttpMethod.Patch, $"/api/v1/company/employees/{t.EmployeeId}/status", t.Admin.AccessToken,
            new { isActive = false });
        Assert.True(deactivate.IsSuccessStatusCode, await deactivate.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.Unauthorized, (await SendAsync(HttpMethod.Get, "/api/v1/leads", employee.AccessToken)).StatusCode);
    }
}
