using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;
using MiniCRM.Application.Common.Interfaces;

namespace MiniCRM.Api.Hubs;

/// <summary>
/// Tracks open SignalR connections per user so they can be closed server-side when the user's sessions are revoked
/// (password change/reset, deactivation). A connection is authenticated once, when it opens, so without this an
/// already-open socket would keep receiving events after the user was signed out everywhere.
/// </summary>
public sealed class HubConnectionRegistry : IRealtimeConnectionTerminator
{
    private readonly ConcurrentDictionary<Guid, ConcurrentDictionary<string, HubCallerContext>> _connections = new();
    private readonly ILogger<HubConnectionRegistry> _logger;

    public HubConnectionRegistry(ILogger<HubConnectionRegistry> logger)
    {
        _logger = logger;
    }

    public void Register(Guid userId, HubCallerContext context)
    {
        var perUser = _connections.GetOrAdd(userId, _ => new ConcurrentDictionary<string, HubCallerContext>());
        perUser[context.ConnectionId] = context;
    }

    public void Unregister(Guid userId, string connectionId)
    {
        if (_connections.TryGetValue(userId, out var perUser))
        {
            perUser.TryRemove(connectionId, out _);
            if (perUser.IsEmpty)
            {
                _connections.TryRemove(new KeyValuePair<Guid, ConcurrentDictionary<string, HubCallerContext>>(userId, perUser));
            }
        }
    }

    public int CountFor(Guid userId) => _connections.TryGetValue(userId, out var perUser) ? perUser.Count : 0;

    public void DisconnectUser(Guid userId)
    {
        if (!_connections.TryRemove(userId, out var perUser))
        {
            return;
        }

        foreach (var context in perUser.Values)
        {
            context.Abort();
        }

        _logger.LogInformation("Closed {Count} real-time connection(s) for user {UserId} after session revocation",
            perUser.Count, userId);
    }
}
