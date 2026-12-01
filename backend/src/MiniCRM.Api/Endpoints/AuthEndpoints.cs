using System.Security.Claims;
using MiniCRM.Application.Auth.Models;
using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Api.Endpoints;

public static class AuthEndpoints
{
    public const string CredentialRateLimitPolicy = "credential-endpoints";

    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/auth").WithTags("Authentication");

        group.MapPost("/login", async (
            LoginRequest request,
            IAuthService authService,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var ipAddress = httpContext.Connection.RemoteIpAddress?.ToString();
            var result = await authService.LoginAsync(request, ipAddress, ct);

            if (!result.Success)
            {
                return Results.Problem(
                    detail: result.Error,
                    statusCode: StatusCodes.Status401Unauthorized,
                    title: "Authentication Failed");
            }

            return Results.Ok(new
            {
                accessToken = result.AccessToken,
                refreshToken = result.RefreshToken,
                user = result.User
            });
        })
        .RequireRateLimiting(CredentialRateLimitPolicy)
        .WithName("Login")
        .Produces(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapPost("/refresh", async (
            RefreshRequest request,
            IAuthService authService,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var ipAddress = httpContext.Connection.RemoteIpAddress?.ToString();
            var result = await authService.RefreshTokenAsync(request, ipAddress, ct);

            if (!result.Success)
            {
                return Results.Problem(
                    detail: result.Error,
                    statusCode: StatusCodes.Status401Unauthorized,
                    title: "Token Refresh Failed");
            }

            return Results.Ok(new
            {
                accessToken = result.AccessToken,
                refreshToken = result.RefreshToken,
                user = result.User
            });
        })
        .RequireRateLimiting(CredentialRateLimitPolicy)
        .WithName("RefreshToken")
        .Produces(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapPost("/logout", async (
            RefreshRequest request,
            IAuthService authService,
            CancellationToken ct) =>
        {
            await authService.LogoutAsync(request.RefreshToken, ct);
            return Results.Ok(new { message = "Logged out successfully" });
        })
        .WithName("Logout")
        .Produces(StatusCodes.Status200OK);

        group.MapGet("/me", async (
            ClaimsPrincipal principal,
            IAuthService authService,
            CancellationToken ct) =>
        {
            var subClaim = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value
                ?? principal.FindFirst("sub")?.Value;

            if (string.IsNullOrEmpty(subClaim) || !Guid.TryParse(subClaim, out var userId))
            {
                return Results.Unauthorized();
            }

            var companyClaim = principal.FindFirst("company_id")?.Value;
            Guid? companyId = Guid.TryParse(companyClaim, out var parsedCompanyId) ? parsedCompanyId : null;

            var profile = await authService.GetCurrentUserProfileAsync(userId, companyId, ct);
            if (profile == null)
            {
                return Results.Unauthorized();
            }

            return Results.Ok(profile);
        })
        .RequireAuthorization()
        .WithName("GetCurrentUser")
        .Produces<AuthenticatedUserDto>(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status401Unauthorized);

        return endpoints;
    }
}

