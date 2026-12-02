using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.DependencyInjection;
using MiniCRM.Infrastructure.Data;

namespace MiniCRM.IntegrationTests;

public class CustomWebApplicationFactory : WebApplicationFactory<Program>
{
    public static readonly System.Text.Json.JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() }
    };

    private readonly SqliteConnection _connection;
    private static bool _initialized = false;
    private static readonly object _lock = new();

    public CustomWebApplicationFactory()
    {
        Environment.SetEnvironmentVariable("DatabaseProvider", "Sqlite");
        Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", "Testing");

        _connection = new SqliteConnection("DataSource=file:memdb_suite?mode=memory&cache=shared");
        _connection.Open();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("DatabaseProvider", "Sqlite");
        builder.UseSetting("ConnectionStrings:SqliteConnection", "DataSource=file:memdb_suite?mode=memory&cache=shared");
        builder.UseSetting("Jwt:SigningKey", "MiniCrmIntegrationTestingSecretKey2026!MustBeAtLeast32BytesLong!");

        // Tests drive the inbox processor explicitly; the 2-second background poller would race with them
        // (double-processing the same item and making retry counts nondeterministic).
        builder.ConfigureTestServices(services =>
        {
            var worker = services.FirstOrDefault(d => d.ImplementationType == typeof(MiniCRM.Infrastructure.Services.WhatsAppInboxBackgroundWorker));
            if (worker != null)
            {
                services.Remove(worker);
            }
        });
    }

    public void EnsureDatabaseInitialized()
    {
        lock (_lock)
        {
            if (!_initialized)
            {
                using var scope = Services.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();
                db.Database.EnsureCreated();

                var seeder = scope.ServiceProvider.GetRequiredService<DataSeeder>();
                seeder.SeedAsync().GetAwaiter().GetResult();

                _initialized = true;
            }
        }
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        _connection.Dispose();
    }
}
