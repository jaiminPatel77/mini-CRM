using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using MiniCRM.Application.Common.Interfaces;
using MiniCRM.Domain.Common;
using MiniCRM.Domain.Entities;

namespace MiniCRM.Infrastructure.Data;

public class MiniCrmDbContext : DbContext
{
    private readonly ITenantContext _tenantContext;

    public MiniCrmDbContext(
        DbContextOptions<MiniCrmDbContext> options,
        ITenantContext tenantContext)
        : base(options)
    {
        _tenantContext = tenantContext;
    }

    public Guid? CurrentTenantCompanyId => _tenantContext.CurrentCompanyId;
    public bool HasTenant => _tenantContext.HasTenant;
    public Guid? RestrictedToUserId => _tenantContext.RestrictedToUserId;

    public DbSet<Company> Companies => Set<Company>();
    public DbSet<User> Users => Set<User>();
    public DbSet<CompanyUser> CompanyUsers => Set<CompanyUser>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Lead> Leads => Set<Lead>();
    public DbSet<Message> Messages => Set<Message>();
    public DbSet<LeadActivity> LeadActivities => Set<LeadActivity>();
    public DbSet<LeadComment> LeadComments => Set<LeadComment>();
    public DbSet<WhatsAppAccount> WhatsAppAccounts => Set<WhatsAppAccount>();
    public DbSet<WhatsAppInboxItem> WhatsAppInbox => Set<WhatsAppInboxItem>();
    public DbSet<CompanyUserLimits> CompanyUserLimits => Set<CompanyUserLimits>();
    public DbSet<Announcement> Announcements => Set<Announcement>();
    public DbSet<AnnouncementCompanyTarget> AnnouncementCompanyTargets => Set<AnnouncementCompanyTarget>();
    public DbSet<UserNotification> UserNotifications => Set<UserNotification>();
    public DbSet<SecurityAuditEvent> SecurityAuditEvents => Set<SecurityAuditEvent>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(MiniCrmDbContext).Assembly);

        // Apply tenant isolation query filter.
        // Employees (RestrictedToUserId set) additionally only see leads assigned to them,
        // and the comments / activities / messages belonging to those leads.
        modelBuilder.Entity<CompanyUser>()
            .HasQueryFilter(cu => !HasTenant || cu.CompanyId == CurrentTenantCompanyId);

        modelBuilder.Entity<Lead>()
            .HasQueryFilter(l => (!HasTenant || l.CompanyId == CurrentTenantCompanyId) &&
                       (RestrictedToUserId == null || l.AssignedToUserId == RestrictedToUserId));

        modelBuilder.Entity<Message>()
            .HasQueryFilter(m => (!HasTenant || m.CompanyId == CurrentTenantCompanyId) &&
                       (RestrictedToUserId == null || m.Lead.AssignedToUserId == RestrictedToUserId));

        modelBuilder.Entity<LeadActivity>()
            .HasQueryFilter(la => (!HasTenant || la.CompanyId == CurrentTenantCompanyId) &&
                        (RestrictedToUserId == null || la.Lead.AssignedToUserId == RestrictedToUserId));

        modelBuilder.Entity<LeadComment>()
            .HasQueryFilter(lc => (!HasTenant || lc.CompanyId == CurrentTenantCompanyId) &&
                        (RestrictedToUserId == null || lc.Lead.AssignedToUserId == RestrictedToUserId));

        modelBuilder.Entity<WhatsAppAccount>()
            .HasQueryFilter(w => !HasTenant || w.CompanyId == CurrentTenantCompanyId);

        modelBuilder.Entity<UserNotification>()
            .HasQueryFilter(un => !HasTenant || un.CompanyId == CurrentTenantCompanyId);
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        EnforceTenantBoundariesAndAudit();
        return base.SaveChangesAsync(cancellationToken);
    }

    public override int SaveChanges()
    {
        EnforceTenantBoundariesAndAudit();
        return base.SaveChanges();
    }

    private void EnforceTenantBoundariesAndAudit()
    {
        var now = DateTime.UtcNow;

        foreach (var entry in ChangeTracker.Entries<BaseEntity>())
        {
            if (entry.State == EntityState.Added)
            {
                if (entry.Entity.CreatedAt == default)
                {
                    entry.Entity.CreatedAt = now;
                }
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Entity.UpdatedAt = now;
            }
        }

        if (!_tenantContext.HasTenant)
        {
            return;
        }

        var activeCompanyId = _tenantContext.CurrentCompanyId!.Value;

        foreach (var entry in ChangeTracker.Entries<ITenantEntity>())
        {
            if (entry.State == EntityState.Added)
            {
                if (entry.Entity.CompanyId == Guid.Empty)
                {
                    entry.Entity.CompanyId = activeCompanyId;
                }
                else if (entry.Entity.CompanyId != activeCompanyId)
                {
                    throw new InvalidOperationException(
                        $"Cross-tenant write rejected. Entity '{entry.Entity.GetType().Name}' has CompanyId '{entry.Entity.CompanyId}' but active tenant is '{activeCompanyId}'.");
                }
            }
            else if (entry.State == EntityState.Modified)
            {
                if (entry.Entity.CompanyId != activeCompanyId)
                {
                    throw new InvalidOperationException(
                        $"Cross-tenant update rejected. Entity '{entry.Entity.GetType().Name}' belongs to CompanyId '{entry.Entity.CompanyId}' but active tenant is '{activeCompanyId}'.");
                }
            }
        }
    }
}
