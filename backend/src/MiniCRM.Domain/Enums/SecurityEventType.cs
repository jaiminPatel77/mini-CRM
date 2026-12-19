namespace MiniCRM.Domain.Enums;

/// <summary>Security-relevant events written to the SecurityAuditEvents table. Stored as text.</summary>
public enum SecurityEventType
{
    LoginSucceeded = 1,
    LoginFailed = 2,
    LoginBlockedLockedOut = 3,
    AccountLockedOut = 4,
    PasswordChanged = 5,
    PasswordChangeFailed = 6,
    PasswordResetByAdmin = 7,
    PasswordResetByPlatformOwner = 8,
    PasswordResetBreakGlass = 9,
}
