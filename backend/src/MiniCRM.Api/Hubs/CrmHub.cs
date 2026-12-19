using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Api.Hubs;

/// <summary>
/// Real-time hub. Every connection is placed in tenant-scoped groups derived from signed JWT claims only:
/// <list type="bullet">
///   <item><c>company_{id}</c> — every member of the company.</item>
///   <item><c>company_{id}_admins</c> — Company Admins (receive every lead event of the company).</item>
///   <item><c>company_{id}_user_{userId}</c> — a single user inside that company (assigned-lead events, notifications).</item>
/// </list>
/// Clients cannot join groups themselves (the hub exposes no join methods).
/// </summary>
[Authorize(Policy = "RequireCompanyMember")]
public class CrmHub : Hub<ICrmHubClient>
{
    private readonly ILogger<CrmHub> _logger;
    private readonly HubConnectionRegistry? _registry;

    public CrmHub(ILogger<CrmHub> logger, HubConnectionRegistry? registry = null)
    {
        _logger = logger;
        _registry = registry;
    }

    public static string GetCompanyGroupName(Guid companyId) => $"company_{companyId:N}";

    public static string GetCompanyAdminsGroupName(Guid companyId) => $"company_{companyId:N}_admins";

    public static string GetCompanyUserGroupName(Guid companyId, Guid userId) => $"company_{companyId:N}_user_{userId:N}";

    public override async Task OnConnectedAsync()
    {
        var companyIdClaim = Context.User?.FindFirst("company_id")?.Value;
        if (string.IsNullOrWhiteSpace(companyIdClaim) || !Guid.TryParse(companyIdClaim, out var companyId))
        {
            _logger.LogWarning("Rejecting SignalR connection {ConnectionId}: missing or invalid company_id claim", Context.ConnectionId);
            Context.Abort();
            return;
        }

        var userIdClaim = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? Context.User?.FindFirst("sub")?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId) || userId == Guid.Empty)
        {
            _logger.LogWarning("Rejecting SignalR connection {ConnectionId}: missing or invalid user id claim", Context.ConnectionId);
            Context.Abort();
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, GetCompanyGroupName(companyId));
        await Groups.AddToGroupAsync(Context.ConnectionId, GetCompanyUserGroupName(companyId, userId));

        var isAdmin = Context.User!.IsInRole("CompanyAdmin");
        if (isAdmin)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, GetCompanyAdminsGroupName(companyId));
        }

        // Tracked so the connection can be closed if the user's sessions are revoked (password change/reset).
        _registry?.Register(userId, Context);

        _logger.LogInformation("SignalR client {ConnectionId} (User {UserId}, Admin={IsAdmin}) joined company {CompanyId} groups",
            Context.ConnectionId, userId, isAdmin, companyId);

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        // SignalR removes a connection from all of its groups automatically on disconnect.
        var userIdClaim = Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? Context.User?.FindFirst("sub")?.Value;
        if (Guid.TryParse(userIdClaim, out var userId))
        {
            _registry?.Unregister(userId, Context.ConnectionId);
        }

        _logger.LogInformation("SignalR client {ConnectionId} disconnected", Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }
}
