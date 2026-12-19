using System.Security.Claims;
using MiniCRM.Application.Auth.Models;
using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Api.Endpoints;

/// <summary>
/// Password management: self-service change, Company Admin reset of members, Platform Owner reset of company admins.
/// Responses that contain a temporary password are marked no-store so no cache keeps them.
/// </summary>
public static class PasswordEndpoints
{
    public static IEndpointRouteBuilder MapPasswordEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapPost("/api/v1/auth/change-password", async (
            ChangePasswordRequest request,
            ClaimsPrincipal principal,
            IAuthService authService,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var userId = GetUserId(principal);
            if (userId == null)
            {
                return Results.Unauthorized();
            }

            var companyClaim = principal.FindFirst("company_id")?.Value;
            Guid? companyId = Guid.TryParse(companyClaim, out var parsedCompanyId) ? parsedCompanyId : null;

            var result = await authService.ChangePasswordAsync(userId.Value, companyId, request, GetClientInfo(httpContext), ct);
            if (!result.Success)
            {
                return Results.Problem(
                    detail: result.Error,
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "Password Change Failed");
            }

            httpContext.Response.Headers.CacheControl = "no-store";
            return Results.Ok(new
            {
                accessToken = result.AccessToken,
                refreshToken = result.RefreshToken,
                user = result.User,
            });
        })
        .RequireAuthorization()
        .RequireRateLimiting(AuthEndpoints.CredentialRateLimitPolicy)
        .WithTags("Authentication")
        .WithName("ChangePassword")
        .Produces(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status400BadRequest);

        endpoints.MapPost("/api/v1/company/employees/{id:guid}/reset-password", async (
            Guid id,
            ClaimsPrincipal principal,
            IPasswordResetService resetService,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var actorId = GetUserId(principal);
            if (actorId == null)
            {
                return Results.Unauthorized();
            }

            return await RunResetAsync(httpContext, () =>
                resetService.ResetCompanyMemberPasswordAsync(actorId.Value, id, GetClientInfo(httpContext), ct));
        })
        .RequireAuthorization("RequireCompanyAdmin")
        .RequireRateLimiting(AuthEndpoints.CredentialRateLimitPolicy)
        .WithTags("Company Employees")
        .WithName("ResetEmployeePassword")
        .Produces<PasswordResetResult>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status404NotFound);

        endpoints.MapGet("/api/v1/platform/companies/{id:guid}/admins", async (
            Guid id,
            IPasswordResetService resetService,
            CancellationToken ct) =>
        {
            try
            {
                return Results.Ok(await resetService.GetCompanyAdminsAsync(id, ct));
            }
            catch (KeyNotFoundException ex)
            {
                return Results.Problem(detail: ex.Message, statusCode: StatusCodes.Status404NotFound, title: "Not Found");
            }
        })
        .RequireAuthorization("RequirePlatformOwner")
        .WithTags("Platform Companies")
        .WithName("GetCompanyAdmins")
        .Produces<IReadOnlyList<CompanyAdminDto>>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status404NotFound);

        endpoints.MapPost("/api/v1/platform/companies/{id:guid}/admins/{userId:guid}/reset-password", async (
            Guid id,
            Guid userId,
            ClaimsPrincipal principal,
            IPasswordResetService resetService,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var actorId = GetUserId(principal);
            if (actorId == null)
            {
                return Results.Unauthorized();
            }

            return await RunResetAsync(httpContext, () =>
                resetService.ResetCompanyAdminPasswordAsync(actorId.Value, id, userId, GetClientInfo(httpContext), ct));
        })
        .RequireAuthorization("RequirePlatformOwner")
        .RequireRateLimiting(AuthEndpoints.CredentialRateLimitPolicy)
        .WithTags("Platform Companies")
        .WithName("ResetCompanyAdminPassword")
        .Produces<PasswordResetResult>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status404NotFound);

        return endpoints;
    }

    private static async Task<IResult> RunResetAsync(HttpContext httpContext, Func<Task<PasswordResetResult>> reset)
    {
        try
        {
            var result = await reset();
            httpContext.Response.Headers.CacheControl = "no-store";
            return Results.Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return Results.Problem(detail: ex.Message, statusCode: StatusCodes.Status404NotFound, title: "Password Reset Failed");
        }
        catch (UnauthorizedAccessException ex)
        {
            return Results.Problem(detail: ex.Message, statusCode: StatusCodes.Status403Forbidden, title: "Password Reset Not Allowed");
        }
        catch (InvalidOperationException ex)
        {
            return Results.Problem(detail: ex.Message, statusCode: StatusCodes.Status400BadRequest, title: "Password Reset Failed");
        }
    }

    internal static Guid? GetUserId(ClaimsPrincipal principal)
    {
        var value = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? principal.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var id) && id != Guid.Empty ? id : null;
    }

    internal static ClientInfo GetClientInfo(HttpContext httpContext) =>
        new(httpContext.Connection.RemoteIpAddress?.ToString(), httpContext.Request.Headers.UserAgent.ToString());
}
