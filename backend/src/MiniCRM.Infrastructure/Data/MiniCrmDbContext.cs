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

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(MiniCrmDbContext).Assembly);

        // Tenant isolation query filters. These FAIL CLOSED: with no active tenant
        // (background workers, webhooks, anonymous or platform-owner requests) they
        // return no rows. Code that legitimately works across tenants must opt out
        // explicitly with IgnoreQueryFilters() and apply its own CompanyId predicate.
        modelBuilder.Entity<CompanyUser>()
            .HasQueryFilter(cu => HasTenant && cu.CompanyId == CurrentTenantCompanyId);

        modelBuilder.Entity<Lead>()
            .HasQueryFilter(l => HasTenant && l.CompanyId == CurrentTenantCompanyId);

        modelBuilder.Entity<Message>()
            .HasQueryFilter(m => HasTenant && m.CompanyId == CurrentTenantCompanyId);

        modelBuilder.Entity<LeadActivity>()
            .HasQueryFilter(la => HasTenant && la.CompanyId == CurrentTenantCompanyId);

        modelBuilder.Entity<LeadComment>()
            .HasQueryFilter(lc => HasTenant && lc.CompanyId == CurrentTenantCompanyId);

        modelBuilder.Entity<WhatsAppAccount>()
            .HasQueryFilter(w => HasTenant && w.CompanyId == CurrentTenantCompanyId);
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
            // System context (seeder, webhook processor, platform owner). Writes are
            // allowed, but every tenant-owned row must name its company explicitly;
            // an empty CompanyId would create an orphaned, unscoped row.
            foreach (var entry in ChangeTracker.Entries<ITenantEntity>())
            {
                if (entry.State is EntityState.Added or EntityState.Modified
                    && entry.Entity.CompanyId == Guid.Empty)
                {
                    throw new InvalidOperationException(
                        $"Tenant-less write rejected. Entity '{entry.Entity.GetType().Name}' has no CompanyId and no tenant is active.");
                }
            }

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
