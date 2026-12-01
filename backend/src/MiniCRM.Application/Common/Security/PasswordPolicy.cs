namespace MiniCRM.Application.Common.Security;

/// <summary>
/// Minimum password rules for accounts created through the API (company admins and employees).
/// Deliberately small: length, not equal to the email/login, and not a single character class.
/// </summary>
public static class PasswordPolicy
{
    public const int MinimumLength = 8;

    /// <summary>Returns null when the password is acceptable, otherwise a user-facing reason.</summary>
    public static string? Validate(string? password, string? email)
    {
        if (string.IsNullOrWhiteSpace(password))
        {
            return "Password is required.";
        }

        if (password.Length < MinimumLength)
        {
            return $"Password must be at least {MinimumLength} characters long.";
        }

        if (!string.IsNullOrWhiteSpace(email) &&
            string.Equals(password.Trim(), email.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            return "Password must not be the same as the email address.";
        }

        var hasLetter = password.Any(char.IsLetter);
        var hasNonLetter = password.Any(c => !char.IsLetter(c));
        if (!hasLetter || !hasNonLetter)
        {
            return "Password must contain at least one letter and at least one digit or symbol.";
        }

        return null;
    }
}
