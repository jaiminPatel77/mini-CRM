using System.Text;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Common.Security;

namespace MiniCRM.Api.Commands;

/// <summary>
/// Server-console recovery for a forgotten Platform Owner password. Not reachable over HTTP: it can only be run by
/// someone with shell access to the server, which is the proof of identity.
/// <code>docker exec -it minicrm-api dotnet MiniCRM.Api.dll reset-platform-owner [--email owner@example.com]</code>
/// The new password is typed at a hidden prompt (never passed as an argument, so it is not kept in shell history).
/// </summary>
public static class BreakGlassCommand
{
    public const string Name = "reset-platform-owner";

    public static async Task<int> RunAsync(IServiceProvider services, string[] args)
    {
        string? email = null;
        for (var i = 0; i < args.Length; i++)
        {
            if (args[i] is "--email" or "-e" && i + 1 < args.Length)
            {
                email = args[++i];
            }
        }

        Console.WriteLine();
        Console.WriteLine("Mini CRM: reset the Platform Owner password");
        Console.WriteLine($"Use at least {PasswordPolicy.PlatformOwnerMinimumLength} characters. Input is hidden.");
        Console.WriteLine();

        var first = ReadSecret("New password: ");
        var second = ReadSecret("Repeat new password: ");
        if (!string.Equals(first, second, StringComparison.Ordinal))
        {
            Console.Error.WriteLine("The two passwords do not match. Nothing was changed.");
            return 2;
        }

        try
        {
            using var scope = services.CreateScope();
            var resetService = scope.ServiceProvider.GetRequiredService<IPasswordResetService>();
            var resetEmail = await resetService.BreakGlassResetPlatformOwnerAsync(email, first);
            Console.WriteLine();
            Console.WriteLine($"Password reset for {resetEmail}. All of this account's sessions are signed out within 30 seconds.");
            return 0;
        }
        catch (Exception ex) when (ex is InvalidOperationException or KeyNotFoundException)
        {
            Console.Error.WriteLine($"Not changed: {ex.Message}");
            return 1;
        }
    }

    private static string ReadSecret(string prompt)
    {
        Console.Write(prompt);
        if (Console.IsInputRedirected)
        {
            // Non-interactive (piped) input: read a line; nothing is echoed by the terminal in that case either.
            var line = Console.In.ReadLine() ?? string.Empty;
            Console.WriteLine();
            return line;
        }

        var buffer = new StringBuilder();
        while (true)
        {
            var key = Console.ReadKey(intercept: true);
            if (key.Key == ConsoleKey.Enter)
            {
                Console.WriteLine();
                return buffer.ToString();
            }

            if (key.Key == ConsoleKey.Backspace)
            {
                if (buffer.Length > 0) buffer.Length--;
                continue;
            }

            if (!char.IsControl(key.KeyChar))
            {
                buffer.Append(key.KeyChar);
            }
        }
    }
}
