using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using MiniCRM.Application.Common.Models;
using Xunit;

namespace MiniCRM.IntegrationTests;

public class ApiEndpointTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;

    public ApiEndpointTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task GetHealthLive_ReturnsOk()
    {
        var response = await _client.GetAsync("/health/live");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task GetVersion_ReturnsValidAppVersionResponse()
    {
        var response = await _client.GetAsync("/api/v1/version");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var data = await response.Content.ReadFromJsonAsync<AppVersionResponse>();
        Assert.NotNull(data);
        Assert.Equal("1.0.0", data.ApiVersion);
        Assert.Equal("0.1.0", data.MinClientVersion);
        Assert.True(data.ServerTimeUtc <= DateTime.UtcNow);
    }

    [Fact]
    public async Task DesktopOrigin_IsAllowedByCors()
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/version");
        request.Headers.Add("Origin", "app://minicrm");

        var response = await _client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.Contains("Access-Control-Allow-Origin"));
        Assert.Equal("app://minicrm", response.Headers.GetValues("Access-Control-Allow-Origin").First());
    }
}
