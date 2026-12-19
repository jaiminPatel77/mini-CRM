namespace MiniCRM.Application.Common.Security;

/// <summary>Custom JWT claim names used by the API.</summary>
public static class AuthClaimTypes
{
    /// <summary>The user's <c>SecurityStamp</c> when the token was issued. Checked on every request.</summary>
    public const string SecurityStamp = "sstamp";

    /// <summary>Present (value "true") when the user must change their password before using the app.</summary>
    public const string PasswordChangeRequired = "pwd_change_required";
}
