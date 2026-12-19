using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Infrastructure.Data;
using MiniCRM.Infrastructure.Services;

namespace MiniCRM.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructureServices(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddScoped<ITenantContext, TenantContext>();
        services.AddSingleton<IPasswordHasherService, PasswordHasherService>();
        services.AddSingleton<IJwtTokenService, JwtTokenService>();
        services.AddScoped<IRefreshTokenService, RefreshTokenService>();
        services.AddScoped<IAuthService, AuthService>();
        // Session & credential security (security stamp checks, sign-out everywhere, audit, admin resets).
        services.AddMemoryCache();
        services.AddSingleton<IUserSessionValidator, UserSessionValidator>();
        services.TryAddSingleton<IRealtimeConnectionTerminator, NoOpRealtimeConnectionTerminator>();
        services.AddScoped<ISessionRevocationService, SessionRevocationService>();
        services.AddScoped<SecurityAuditLog>();
        services.AddScoped<IPasswordResetService, PasswordResetService>();
        services.AddScoped<ICompanyService, CompanyService>();
        services.AddScoped<IEmployeeService, EmployeeService>();
        services.AddScoped<ILeadActivityService, LeadActivityService>();
        services.AddScoped<IMessageService, MessageService>();
        services.AddScoped<ILeadService, LeadService>();
        services.AddScoped<ICommentService, CommentService>();
        services.AddScoped<IKanbanService, KanbanService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IExcelExportService, ExcelExportService>();
        services.AddScoped<IWhatsAppWebhookService, WhatsAppWebhookService>();
        services.AddScoped<IWhatsAppInboxProcessor, WhatsAppInboxProcessor>();
        services.AddScoped<IWhatsAppAccountService, WhatsAppAccountService>();
        services.AddSingleton<IWhatsAppTokenProtector, WhatsAppTokenProtector>();
        services.AddHostedService<WhatsAppInboxBackgroundWorker>();
        services.TryAddScoped<ICrmNotificationService, NoOpCrmNotificationService>();
        services.AddScoped<IAnnouncementService, AnnouncementService>();
        services.AddScoped<DataSeeder>();

        services.AddHealthChecks();

        var dbProvider = configuration["DatabaseProvider"] ?? "PostgreSql";
        if (dbProvider.Equals("Sqlite", StringComparison.OrdinalIgnoreCase))
        {
            services.AddDbContext<MiniCrmDbContext>((sp, options) =>
            {
                options.ConfigureWarnings(w => w.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning));
                var conn = sp.GetService<SqliteConnection>();
                if (conn != null)
                {
                    options.UseSqlite(conn);
                }
                else
                {
                    var sqliteConn = configuration.GetConnectionString("SqliteConnection")
                        ?? "DataSource=file:memdb_default?mode=memory&cache=shared";
                    options.UseSqlite(sqliteConn);
                }
            });
        }
        else
        {
            var connectionString = configuration.GetConnectionString("DefaultConnection")
                ?? "Host=localhost;Port=5432;Database=minicrm_db;Username=minicrm_user;Password=minicrm_password";

            services.AddDbContext<MiniCrmDbContext>(options =>
                options.UseNpgsql(connectionString));

            services.AddHealthChecks()
                .AddDbContextCheck<MiniCrmDbContext>(
                    name: "postgresql",
                    tags: ["db", "ready"]);
        }

        return services;
    }
}
