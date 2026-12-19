using MiniCRM.Application.Common.Security;

namespace MiniCRM.Api.Middleware;

/// <summary>
/// After an administrator reset, the user's token carries <see cref="AuthClaimTypes.PasswordChangeRequired"/>.
/// Until they choose a new password, only the endpoints needed to do that (and to sign out) are reachable.
/// </summary>
public class PasswordChangeRequiredMiddleware
{
    public const string ErrorCode = "password_change_required";

    private static readonly string[] AllowedPrefixes =
    {
        "/api/v1/auth/change-password",
        "/api/v1/auth/logout",
        "/api/v1/auth/me",
        "/api/v1/auth/refresh",
        "/api/v1/version",
        "/health",
    };

    private readonly RequestDelegate _next;

    public PasswordChangeRequiredMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        if (context.User.Identity?.IsAuthenticated == true &&
            context.User.HasClaim(AuthClaimTypes.PasswordChangeRequired, "true"))
        {
            var path = context.Request.Path;
            var allowed = AllowedPrefixes.Any(prefix => path.StartsWithSegments(prefix, StringComparison.OrdinalIgnoreCase));
            if (!allowed)
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                await context.Response.WriteAsJsonAsync(new
                {
                    type = "https://tools.ietf.org/html/rfc9110#section-15.5.4",
                    title = "Password change required",
                    status = StatusCodes.Status403Forbidden,
                    detail = "Your password was reset by an administrator. Choose a new password to continue.",
                    code = ErrorCode,
                });
                return;
            }
        }

        await _next(context);
    }
}
