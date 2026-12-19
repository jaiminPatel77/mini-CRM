using MiniCRM.Domain.Enums;

namespace MiniCRM.Domain.Entities;

/// <summary>
/// Append-only record of sign-ins and credential changes. Platform-level (not tenant-filtered).
/// Never stores passwords, tokens or temporary passwords.
/// </summary>
public class SecurityAuditEvent
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public SecurityEventType EventType { get; set; }

    /// <summary>The account the event is about (null when a sign-in names an unknown email).</summary>
    public Guid? UserId { get; set; }

    /// <summary>Who performed the action when it was not the account owner (e.g. the admin who reset a password).</summary>
    public Guid? ActorUserId { get; set; }

    public Guid? CompanyId { get; set; }

    /// <summary>The email used in the attempt, normalized and truncated.</summary>
    public string? Email { get; set; }

    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }

    /// <summary>Short, non-secret explanation.</summary>
    public string? Details { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
