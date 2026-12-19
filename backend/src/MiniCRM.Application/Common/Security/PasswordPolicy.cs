using System.Text;

namespace MiniCRM.Application.Common.Security;

/// <summary>Who the password is for: used for context-word checks and the Platform Owner's longer minimum.</summary>
public record PasswordContext(
    string? Email,
    string? FullName = null,
    string? CompanyName = null,
    bool IsPlatformOwner = false);

/// <summary>
/// Password rules, following NIST SP 800-63B / OWASP guidance:
/// length over complexity (12+, 16+ for the Platform Owner, up to 128), no "must contain a symbol" rules,
/// and a check against common passwords, keyboard/number runs and words tied to the user or this product.
/// Every rejection explains why. Applied whenever a password is set (create, change, reset).
/// </summary>
public static class PasswordPolicy
{
    public const int MinimumLength = 12;
    public const int PlatformOwnerMinimumLength = 16;
    public const int MaximumLength = 128;

    /// <summary>Returns null when the password is acceptable, otherwise a user-facing reason.</summary>
    public static string? Validate(string? password, string? email) => Validate(password, new PasswordContext(email));

    /// <summary>Returns null when the password is acceptable, otherwise a user-facing reason.</summary>
    public static string? Validate(string? password, PasswordContext context)
    {
        if (string.IsNullOrWhiteSpace(password))
        {
            return "Password is required.";
        }

        // NIST: each Unicode code point counts as one character.
        var length = password.EnumerateRunes().Count();
        var minimum = context.IsPlatformOwner ? PlatformOwnerMinimumLength : MinimumLength;
        if (length < minimum)
        {
            return context.IsPlatformOwner
                ? $"The Platform Owner password must be at least {minimum} characters long."
                : $"Password must be at least {minimum} characters long.";
        }

        if (length > MaximumLength)
        {
            return $"Password must be at most {MaximumLength} characters long.";
        }

        var lower = password.ToLowerInvariant();

        if (lower.Distinct().Count() < 5)
        {
            return "Password is too repetitive. Use a longer mix of different characters or words.";
        }

        if (IsSequence(lower))
        {
            return "Password must not be a keyboard, alphabet or number sequence.";
        }

        // "Rohan@12345678": a run typed straight off the keyboard adds almost nothing, so it counts as one character.
        if (length - PredictableRunExcess(lower) < minimum)
        {
            return "Runs such as 123456 or qwerty count as one character. Add more unrelated words or characters.";
        }

        if (CommonPasswords.Contains(lower))
        {
            return "This password is too common. Choose something less predictable.";
        }

        var contextWords = BuildContextWords(context);

        var emailLocal = LocalPart(context.Email);
        if ((!string.IsNullOrEmpty(context.Email) && lower.Contains(context.Email.Trim().ToLowerInvariant())) ||
            (emailLocal.Length >= 4 && lower.Contains(emailLocal)))
        {
            return "Password must not contain your email address.";
        }

        // The letters of the password, split into words ("Admin@Password123!" -> admin, password).
        // Rejected when every word is a common weak word or a word tied to this user/company/product,
        // which catches "Password1234!", "Summer@2026!!", "Acme@Corp2026" style passwords.
        // Both the literal text and its "de-leeted" form are checked ("P@ssw0rd" -> "password").
        foreach (var variant in new[] { lower, Deleet(lower) })
        {
            var words = LetterWords(variant).Where(w => w.Length >= 3).ToList();
            if (words.Count > 0 && words.All(w => IsMadeOfKnownWords(w, contextWords)))
            {
                return words.Any(w => contextWords.Any(c => w.Contains(c, StringComparison.Ordinal)))
                    ? "Password must not be based on your name, email, company or this product's name."
                    : "Password is based on a common word. Add unrelated words or make it longer.";
            }
        }

        return null;
    }

    /// <summary>
    /// True when a run of letters is entirely made of weak/context words, joined or not:
    /// "password", "acmetools" (acme + tools), "adminpassword". Pieces must be at least 3 letters.
    /// </summary>
    private static bool IsMadeOfKnownWords(string word, HashSet<string> contextWords)
    {
        // canSplit[i]: the first i letters split completely into known words.
        var canSplit = new bool[word.Length + 1];
        canSplit[0] = true;
        for (var end = 3; end <= word.Length; end++)
        {
            for (var start = end - 3; start >= 0 && !canSplit[end]; start--)
            {
                if (!canSplit[start]) continue;
                var piece = word[start..end];
                canSplit[end] = CommonWords.Contains(piece) || contextWords.Contains(piece);
            }
        }
        return canSplit[word.Length];
    }

    private static bool IsSequence(string lower)
    {
        foreach (var sequence in Sequences)
        {
            if (sequence.Contains(lower, StringComparison.Ordinal))
            {
                return true;
            }
        }
        return false;
    }

    /// <summary>How many characters are lost when each sequence run of 5 or more is counted as a single character.</summary>
    private static int PredictableRunExcess(string lower)
    {
        const int shortestRun = 5;
        var excess = 0;
        var start = 0;
        while (start + shortestRun <= lower.Length)
        {
            var length = shortestRun;
            if (!IsSequence(lower.Substring(start, length)))
            {
                start++;
                continue;
            }

            while (start + length < lower.Length && IsSequence(lower.Substring(start, length + 1)))
            {
                length++;
            }
            excess += length - 1;
            start += length;
        }
        return excess;
    }

    private static string LocalPart(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return string.Empty;
        var trimmed = email.Trim().ToLowerInvariant();
        var at = trimmed.IndexOf('@');
        return at > 0 ? trimmed[..at] : trimmed;
    }

    private static HashSet<string> BuildContextWords(PasswordContext context)
    {
        var words = new HashSet<string>(StringComparer.Ordinal) { "minicrm", "mini", "crm" };
        foreach (var source in new[] { LocalPart(context.Email), context.FullName, context.CompanyName })
        {
            if (string.IsNullOrWhiteSpace(source)) continue;
            foreach (var word in LetterWords(source.ToLowerInvariant()))
            {
                if (word.Length >= 3) words.Add(word);
            }
        }
        return words;
    }

    private static IEnumerable<string> LetterWords(string text)
    {
        var current = new StringBuilder();
        foreach (var ch in text)
        {
            if (char.IsLetter(ch))
            {
                current.Append(ch);
            }
            else if (current.Length > 0)
            {
                yield return current.ToString();
                current.Clear();
            }
        }
        if (current.Length > 0) yield return current.ToString();
    }

    /// <summary>Undo common letter substitutions so "P@ssw0rd" is recognized as "password".</summary>
    private static string Deleet(string lower)
    {
        var sb = new StringBuilder(lower.Length);
        for (var i = 0; i < lower.Length; i++)
        {
            var ch = lower[i];
            // Only substitute inside a word ("p@ss" -> "pass"); the literal form is checked separately,
            // so "admin@password" is still seen as the two words "admin" and "password".
            var prevIsLetter = i > 0 && char.IsLetter(lower[i - 1]);
            var nextIsLetter = i + 1 < lower.Length && char.IsLetter(lower[i + 1]);
            var inWord = prevIsLetter && nextIsLetter;
            sb.Append(ch switch
            {
                '@' when inWord => 'a',
                '4' when inWord => 'a',
                '3' when inWord => 'e',
                '1' when inWord => 'i',
                '!' when inWord => 'i',
                '0' when inWord => 'o',
                '$' when inWord => 's',
                '5' when inWord => 's',
                '7' when inWord => 't',
                _ => ch,
            });
        }
        return sb.ToString().Normalize(NormalizationForm.FormC);
    }

    private static readonly string[] Sequences =
    {
        "01234567890123456789012345678901234567890",
        "09876543210987654321098765432109876543210",
        "abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz",
        "zyxwvutsrqponmlkjihgfedcbazyxwvutsrqponmlkjihgfedcba",
        "qwertyuiopasdfghjklzxcvbnmqwertyuiopasdfghjklzxcvbnm",
        "mnbvcxzlkjhgfdsapoiuytrewqmnbvcxzlkjhgfdsapoiuytrewq",
        "qwertyuiop[]asdfghjkl;'zxcvbnm,./",
        "1qaz2wsx3edc4rfv5tgb6yhn7ujm8ik,9ol.0p;/",
        "1q2w3e4r5t6y7u8i9o0p1q2w3e4r5t6y7u8i9o0p",
        "q1w2e3r4t5y6u7i8o9p0q1w2e3r4t5y6u7i8o9p0",
        "!@#$%^&*()_+!@#$%^&*()_+",
        "1234567890-=qwertyuiop[]",
    };

    /// <summary>Common weak words that passwords are often built from (checked after splitting into words).</summary>
    private static readonly HashSet<string> CommonWords = new(StringComparer.Ordinal)
    {
        "password", "passwd", "pass", "passw", "pwd", "qwerty", "qwertz", "azerty", "asdf", "zxcv", "letmein", "welcome",
        "admin", "administrator", "root", "user", "login", "logon", "guest", "test", "tester", "testing", "demo",
        "default", "changeme", "change", "secret", "master", "super", "superuser", "superman", "batman", "iloveyou",
        "love", "lover", "monkey", "dragon", "football", "baseball", "cricket", "soccer", "hockey", "sunshine",
        "princess", "shadow", "trustno", "freedom", "whatever", "hello", "hi", "abc", "abcd", "abcde", "abcdef",
        "india", "bharat", "mumbai", "delhi", "ahmedabad", "pune", "summer", "winter", "spring", "autumn",
        "monday", "friday", "january", "december", "company", "office", "business", "sales", "manager", "owner",
        "platform", "employee", "staff", "team", "temp", "temporary", "access", "secure", "security", "system",
        "computer", "internet", "google", "facebook", "whatsapp", "microsoft", "apple", "samsung", "god", "jesus",
        "krishna", "ganesh", "jaishreeram", "om", "omsairam", "ram", "money", "pokemon", "starwars", "matrix",
        "killer", "hunter", "ranger", "charlie", "michael", "jordan", "thomas", "robert", "daniel", "ashley",
        "jessica", "pepper", "ginger", "cookie", "chocolate", "banana", "orange", "flower", "angel", "baby",
        "qazwsx", "zaq", "xsw", "asdfgh", "zxcvbn", "aaa", "xyz",
    };

    /// <summary>Frequently breached passwords that are long enough to pass the length rule on their own.</summary>
    private static readonly HashSet<string> CommonPasswords = new(StringComparer.Ordinal)
    {
        "123456789012", "1234567890123", "12345678901234", "123456123456", "123123123123", "111111111111",
        "000000000000", "121212121212", "112233445566", "147258369147", "159753159753", "qwertyuiopas",
        "qwerty123456", "qwerty12345678", "1q2w3e4r5t6y", "1qaz2wsx3edc", "zaq12wsxcde3", "zaq1zaq1zaq1",
        "password1234", "password12345", "password123456", "passw0rd1234", "p@ssw0rd1234", "p@ssword1234",
        "iloveyou1234", "iloveyou123456", "welcome12345", "welcome123456", "letmein12345", "administrator",
        "administrator1", "admin1234567", "admin12345678", "changeme1234", "abcdefgh1234", "abcd12345678",
        "abc123456789", "asdfghjkl123", "asdfghjkl;'", "trustno1trustno1", "sunshine1234", "princess1234",
        "football1234", "baseball1234", "superman1234", "1234qwerasdf", "qwerasdfzxcv", "1234567890qwerty",
        "qwertyuiop123", "q1w2e3r4t5y6", "a1b2c3d4e5f6", "aa12345678aa", "11223344556677",
    };
}
