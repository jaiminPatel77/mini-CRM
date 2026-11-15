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
        // 1. Resolve company_id claim from authenticated JWT token
        var companyIdClaim = context.User.FindFirst("company_id")?.Value;
        if (!string.IsNullOrEmpty(companyIdClaim) && Guid.TryParse(companyIdClaim, out var companyIdFromJwt))
        {
            tenantContext.SetTenant(companyIdFromJwt);
        }
        else if (context.Request.Headers.TryGetValue("X-Company-Id", out var headerVal)
                 && Guid.TryParse(headerVal.FirstOrDefault(), out var companyIdFromHeader))
        {
            tenantContext.SetTenant(companyIdFromHeader);
        }

        await _next(context);
    }
}

