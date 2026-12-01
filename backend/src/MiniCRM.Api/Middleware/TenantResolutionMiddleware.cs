using System.Security.Claims;
using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Api.Middleware;

public class TenantResolutionMiddleware
{
    private readonly RequestDelegate _next;

    public TenantResolutionMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context, ITenantContext tenantContext)
    {
        // The tenant is resolved ONLY from the signed company_id claim of an authenticated JWT.
        // A client-supplied header (e.g. X-Company-Id) must never select the tenant: it would let
        // a Platform Owner token (no company_id claim) or an anonymous request pick any company.
        if (context.User.Identity?.IsAuthenticated == true)
        {
            var companyIdClaim = context.User.FindFirst("company_id")?.Value;
            if (!string.IsNullOrEmpty(companyIdClaim) && Guid.TryParse(companyIdClaim, out var companyId))
            {
                tenantContext.SetTenant(companyId);

                // Employees may only see and modify leads assigned to them.
                if (context.User.IsInRole("Employee"))
                {
                    var userIdValue = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value
                        ?? context.User.FindFirst("sub")?.Value;

                    if (Guid.TryParse(userIdValue, out var userId) && userId != Guid.Empty)
                    {
                        tenantContext.RestrictToAssignedUser(userId);
                    }
                    else
                    {
                        // Fail closed: an Employee token without a usable user id gets no data access.
                        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                        return;
                    }
                }
            }
        }

        await _next(context);
    }
}
