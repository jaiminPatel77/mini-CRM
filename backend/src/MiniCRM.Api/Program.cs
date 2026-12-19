using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.IdentityModel.Tokens;
using MiniCRM.Api.Commands;
using MiniCRM.Api.Endpoints;
using MiniCRM.Api.Hubs;
using MiniCRM.Api.Middleware;
using MiniCRM.Api.Services;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Application.Common.Models;
using MiniCRM.Application.Common.Security;
using MiniCRM.Infrastructure;
using MiniCRM.Infrastructure.Data;
using Serilog;

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

try
{
    Log.Information("Starting Mini CRM API Host");

    var builder = WebApplication.CreateBuilder(args);

    builder.Host.UseSerilog((context, services, configuration) => configuration
        .ReadFrom.Configuration(context.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext()
        .WriteTo.Console(),
        preserveStaticLogger: true);

    // Core Framework Services
    builder.Services.AddProblemDetails();
    builder.Services.ConfigureHttpJsonOptions(options =>
    {
        options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });
    builder.Services.AddOpenApi();
    builder.Services.AddSignalR();
    builder.Services.AddScoped<ICrmNotificationService, CrmNotificationService>();
    // Open SignalR connections per user, so revoking a user's sessions also closes their live sockets.
    builder.Services.AddSingleton<HubConnectionRegistry>();
    builder.Services.AddSingleton<IRealtimeConnectionTerminator>(sp => sp.GetRequiredService<HubConnectionRegistry>());

    // Outbound WhatsApp Cloud API client (typed HttpClient; tests replace the primary handler).
    builder.Services.AddHttpClient<IWhatsAppMessageSender, MiniCRM.Infrastructure.Services.WhatsAppCloudApiSender>(client =>
    {
        client.Timeout = TimeSpan.FromSeconds(15);
    });

    // CORS for Electron (app://minicrm) and Angular dev server (http://localhost:4200).
    // Extra exact origins (e.g. a staging web build) can be added via Cors:AllowedOrigins; empty by default.
    var extraCorsOrigins = new HashSet<string>(
        builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>(),
        StringComparer.OrdinalIgnoreCase);

    builder.Services.AddCors(options =>
    {
        options.AddPolicy("DesktopAppPolicy", policy =>
        {
            policy.SetIsOriginAllowed(origin =>
            {
                if (string.IsNullOrWhiteSpace(origin) || !Uri.TryCreate(origin, UriKind.Absolute, out var uri)) return false;
                return (uri.Scheme == "app" && uri.Host == "minicrm") ||
                       (uri.Scheme == "http" && uri.Host == "localhost" && uri.Port == 4200) ||
                       extraCorsOrigins.Contains(origin.TrimEnd('/'));
            })
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
        });
    });

    // Authentication & JWT Configuration
    var jwtSigningKey = builder.Configuration["Jwt:SigningKey"] ?? builder.Configuration["Jwt:Key"];
    if (string.IsNullOrWhiteSpace(jwtSigningKey))
    {
        throw new InvalidOperationException(
            "JWT signing key is not configured. Set 'Jwt:SigningKey' in configuration or environment.");
    }

    if (Encoding.UTF8.GetByteCount(jwtSigningKey) < 32)
    {
        throw new InvalidOperationException(
            "JWT signing key is too weak. The key must be at least 256 bits (32 bytes) in length.");
    }

    var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "MiniCRM.Api";
    var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "MiniCRM.Desktop";

    builder.Services.AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.RequireHttpsMetadata = false;
        options.SaveToken = true;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSigningKey)),
            ClockSkew = TimeSpan.Zero
        };
        options.Events = new JwtBearerEvents
        {
            // Every access token must carry the user's current security stamp. Password change/reset and
            // deactivation rotate the stamp, which signs the user out everywhere on the very next request.
            OnTokenValidated = async context =>
            {
                var principal = context.Principal;
                var subject = principal?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                    ?? principal?.FindFirst("sub")?.Value;
                var stamp = principal?.FindFirst(AuthClaimTypes.SecurityStamp)?.Value;

                if (!Guid.TryParse(subject, out var userId) || string.IsNullOrEmpty(stamp))
                {
                    context.Fail("Session is no longer valid.");
                    return;
                }

                var validator = context.HttpContext.RequestServices.GetRequiredService<IUserSessionValidator>();
                if (!await validator.IsSessionValidAsync(userId, stamp, context.HttpContext.RequestAborted))
                {
                    context.Fail("Session is no longer valid.");
                }
            },
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

    builder.Services.AddAuthorization(options =>
    {
        options.AddPolicy("RequirePlatformOwner", policy =>
            policy.RequireRole("PlatformOwner"));

        // Company-scoped admin operations. Platform Owners have no company_id claim (no tenant),
        // so they must not reach these endpoints: without a tenant the EF query filters are off.
        options.AddPolicy("RequireCompanyAdmin", policy =>
            policy.RequireRole("CompanyAdmin"));

        options.AddPolicy("RequireCompanyMember", policy =>
            policy.RequireRole("CompanyAdmin", "Employee"));
    });

    // Behind Nginx: take the client IP / scheme from X-Forwarded-* (API is reachable only via the
    // internal Docker network, so the immediate proxy is trusted; ForwardLimit=1 uses nginx's hop).
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.ForwardLimit = 1;
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
    });

    // Brute-force protection for credential endpoints (per client IP). 0 disables (default in "Testing").
    var loginPermitPerMinute = builder.Configuration.GetValue<int?>("RateLimiting:LoginPermitPerMinute")
        ?? (builder.Environment.IsEnvironment("Testing") ? 0 : 10);
    builder.Services.AddRateLimiter(options =>
    {
        options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        options.AddPolicy(AuthEndpoints.CredentialRateLimitPolicy, httpContext =>
        {
            if (loginPermitPerMinute <= 0)
            {
                return RateLimitPartition.GetNoLimiter("disabled");
            }

            var clientIp = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
            return RateLimitPartition.GetFixedWindowLimiter(clientIp, _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = loginPermitPerMinute,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
        });
    });

    // Infrastructure (PostgreSQL DbContext, Auth Services, Health Checks)
    builder.Services.AddInfrastructureServices(builder.Configuration);

    var app = builder.Build();

    // Server-console recovery: `dotnet MiniCRM.Api.dll reset-platform-owner [--email x]` (never over HTTP).
    if (args.Length > 0 && args[0] == BreakGlassCommand.Name)
    {
        Environment.ExitCode = await BreakGlassCommand.RunAsync(app.Services, args.Skip(1).ToArray());
        return;
    }

    // Seed default Platform Owner (skip during testing environment)
    if (!app.Environment.IsEnvironment("Testing"))
    {
        using var scope = app.Services.CreateScope();
        try
        {
            var db = scope.ServiceProvider.GetRequiredService<MiniCrmDbContext>();
            if (builder.Configuration["DatabaseProvider"]?.Equals("Sqlite", StringComparison.OrdinalIgnoreCase) == true)
            {
                db.Database.EnsureCreated();
            }

            var seeder = scope.ServiceProvider.GetRequiredService<DataSeeder>();
            await seeder.SeedAsync();
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "Could not run data seeder at startup (database may be pending migrations)");
        }
    }

    app.UseForwardedHeaders();
    app.UseExceptionHandler();
    app.UseSerilogRequestLogging();
    app.UseCors("DesktopAppPolicy");

    app.UseRateLimiter();

    app.UseAuthentication();
    app.UseMiddleware<PasswordChangeRequiredMiddleware>();
    app.UseMiddleware<TenantResolutionMiddleware>();
    app.UseAuthorization();

    if (app.Environment.IsDevelopment())
    {
        app.MapOpenApi();
    }

    // Health Check Endpoints
    app.MapHealthChecks("/health", new HealthCheckOptions
    {
        ResultStatusCodes =
        {
            [HealthStatus.Healthy] = StatusCodes.Status200OK,
            [HealthStatus.Degraded] = StatusCodes.Status200OK,
            [HealthStatus.Unhealthy] = StatusCodes.Status503ServiceUnavailable
        }
    });

    app.MapHealthChecks("/health/live", new HealthCheckOptions
    {
        Predicate = _ => false
    });

    // Version & Compatibility Endpoint
    app.MapGet("/api/v1/version", (IConfiguration configuration, IWebHostEnvironment environment) =>
    {
        var apiVersion = configuration["ClientVersion:CurrentApiVersion"] ?? "1.0.0";
        var minClientVersion = configuration["ClientVersion:MinimumSupported"] ?? "0.1.0";

        var response = new AppVersionResponse(
            ApiVersion: apiVersion,
            MinClientVersion: minClientVersion,
            ServerTimeUtc: DateTime.UtcNow,
            Environment: environment.EnvironmentName
        );

        return Results.Ok(response);
    })
    .WithName("GetVersion")
    .WithTags("System");

    // Phase 4 Endpoints
    app.MapAuthEndpoints();
    app.MapPasswordEndpoints();
    app.MapPlatformEndpoints();
    app.MapCompanyEndpoints();

    // Phase 5 Endpoints
    app.MapLeadEndpoints();

    // Phase 6 Endpoints
    app.MapCommentEndpoints();
    app.MapKanbanEndpoints();

    // Phase 7 SignalR Real-Time Hub
    app.MapHub<CrmHub>("/hubs/crm");

    // Phase 8 WhatsApp Cloud API & Webhooks
    app.MapWhatsAppEndpoints();

    // Phase 9 Dashboard & Reports
    app.MapDashboardEndpoints();

    // V13 Notifications & Announcements
    app.MapAnnouncementEndpoints();
    app.MapNotificationEndpoints();

    app.Run();
}
catch (HostAbortedException)
{
    throw;
}
catch (Exception ex)
{
    Console.Error.WriteLine($"[FATAL CRASH IN PROGRAM]: {ex.GetType().FullName}: {ex.Message}\n{ex.StackTrace}");
    Log.Fatal(ex, "Mini CRM API Host terminated unexpectedly");
    throw;
}
finally
{
    Log.CloseAndFlush();
}

public partial class Program { }
