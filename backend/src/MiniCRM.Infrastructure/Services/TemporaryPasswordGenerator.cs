using System.Security.Cryptography;
using MiniCRM.Application.Common.Security;

namespace MiniCRM.Infrastructure.Services;

/// <summary>
/// Generates one-time temporary passwords for administrator resets: cryptographically random, 20 characters from an
/// alphabet without look-alike characters (no 0/O, 1/l/I), grouped for easy reading aloud, e.g. "kq7m-xw4t-...".
/// </summary>
public static class TemporaryPasswordGenerator
{
    private const string Alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private const int Groups = 4;
    private const int GroupLength = 5;

    public static string Generate(PasswordContext context)
    {
        // Retry in the (astronomically unlikely) case a random value trips a policy rule.
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var groups = new string[Groups];
            for (var g = 0; g < Groups; g++)
            {
                var chars = new char[GroupLength];
                for (var i = 0; i < GroupLength; i++)
                {
                    chars[i] = Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)];
                }
                groups[g] = new string(chars);
            }

            var candidate = string.Join('-', groups);
            if (PasswordPolicy.Validate(candidate, context) == null)
            {
                return candidate;
            }
        }

        throw new InvalidOperationException("Could not generate a temporary password.");
    }
}
