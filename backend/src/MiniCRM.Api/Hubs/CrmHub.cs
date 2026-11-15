using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Api.Hubs;

[Authorize(Policy = "RequireCompanyMember")]
public class CrmHub : Hub<ICrmHubClient>
{
    private readonly ILogger<CrmHub> _logger;

    public CrmHub(ILogger<CrmHub> logger)
    {
        _logger = logger;
    }

    public static string GetCompanyGroupName(Guid companyId) => $"company_{companyId:N}";

    public override async Task OnConnectedAsync()
    {
        var companyIdClaim = Context.User?.FindFirst("company_id")?.Value;
        if (string.IsNullOrWhiteSpace(companyIdClaim) || !Guid.TryParse(companyIdClaim, out var companyId))
        {
            _logger.LogWarning("Rejecting SignalR connection {ConnectionId}: missing or invalid company_id claim", Context.ConnectionId);
            Context.Abort();
            return;
        }

        var groupName = GetCompanyGroupName(companyId);
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);

        _logger.LogInformation("SignalR client {ConnectionId} (User {UserId}) joined company group {GroupName}",
            Context.ConnectionId, Context.UserIdentifier, groupName);

        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var companyIdClaim = Context.User?.FindFirst("company_id")?.Value;
        if (!string.IsNullOrWhiteSpace(companyIdClaim) && Guid.TryParse(companyIdClaim, out var companyId))
        {
            var groupName = GetCompanyGroupName(companyId);
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);

            _logger.LogInformation("SignalR client {ConnectionId} left company group {GroupName}",
                Context.ConnectionId, groupName);
        }

        await base.OnDisconnectedAsync(exception);
    }
}

