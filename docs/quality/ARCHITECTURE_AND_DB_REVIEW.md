# Database Architecture & Security Review

## 1. System Architecture Overview
Mini CRM is designed as an enterprise multi-tenant customer relationship management desktop application with a separated frontend and backend:
- **Presentation Layer:** Angular 18 (Standalone Components, Signals, Reactive Forms, Tailwind CSS) packaged inside Electron 30 with secure IPC isolation (`contextIsolation: true`, `nodeIntegration: false`).
- **Application & API Layer:** ASP.NET Core 10 Minimal APIs, FluentValidation, MediatR/CQRS service patterns, JWT Bearer authentication, and SignalR real-time event streaming (`CrmHub`).
- **Data Access Layer:** Entity Framework Core 10 with dual-database provider abstraction (PostgreSQL `Npgsql` for production/enterprise, SQLite for zero-config local testing).

```mermaid
graph TD
    subgraph Client [Desktop Presentation Layer]
        Electron[Electron Shell v30]
        Angular[Angular 18 Desktop App]
        Electron --> Angular
    end

    subgraph API [ASP.NET Core 10 Backend API]
        AuthMW[JWT Auth Middleware]
        TenantMW[Tenant Resolution Middleware]
        SignalR[SignalR Hub /crm-hub]
        Endpoints[Minimal API Endpoints]
        
        AuthMW --> TenantMW
        TenantMW --> Endpoints
        TenantMW --> SignalR
    end

    subgraph Core [Application & Domain Core]
        TenantCtx[ITenantContext Provider]
        Services[Domain Services & Validators]
    end

    subgraph Data [EF Core Multi-Tenant Persistence]
        DbContext[MiniCrmDbContext]
        QueryFilter[Global Query Filters]
        AuditHook[Tenant Boundary Enforcement Hook]
        Postgres[(PostgreSQL 16 / Npgsql)]
        
        DbContext --> QueryFilter
        DbContext --> AuditHook
        DbContext --> Postgres
    end

    Angular -- REST API (Bearer JWT) --> AuthMW
    Angular -- WSS WebSockets --> SignalR
    Endpoints --> Services
    Services --> DbContext
```

---

## 2. Multi-Tenant Isolation Architecture

### 2.1 Defense-in-Depth Tenant Boundaries
Multi-tenancy in Mini CRM is enforced at three distinct layers:
1. **Tenant Identification & Claims Verification:**
   - On every request, `TenantResolutionMiddleware` parses the authenticated JWT.
   - For tenant members (`CompanyRole.Admin` or `CompanyRole.Employee`), the `company_id` claim is extracted and verified against active database records.
   - For Platform Owners, `IsPlatformOwner == true` permits cross-tenant visibility only on authorized platform management endpoints (`/api/v1/platform/*`).
2. **EF Core Global Query Filters (`SELECT` Isolation):**
   - Every entity implementing `ITenantEntity` (`CompanyUser`, `Lead`, `Message`, `LeadActivity`, `LeadComment`, `WhatsAppAccount`) has an EF Core query filter:
     ```csharp
     modelBuilder.Entity<Lead>()
         .HasQueryFilter(l => !HasTenant || l.CompanyId == CurrentTenantCompanyId);
     ```
   - If a tenant context is active, EF Core automatically appends `WHERE CompanyId = @p` to every generated SQL query.
3. **Save-Time Tenant Stamping & Cross-Tenant Rejection (`INSERT`/`UPDATE` Isolation):**
   - In `MiniCrmDbContext.EnforceTenantBoundariesAndAudit()`:
     ```csharp
     foreach (var entry in ChangeTracker.Entries<ITenantEntity>())
     {
         if (entry.State == EntityState.Added)
         {
             if (entry.Entity.CompanyId == Guid.Empty)
                 entry.Entity.CompanyId = activeCompanyId;
             else if (entry.Entity.CompanyId != activeCompanyId)
                 throw new InvalidOperationException($"Cross-tenant write rejected. Entity '{entry.Entity.GetType().Name}' has CompanyId '{entry.Entity.CompanyId}' but active tenant is '{activeCompanyId}'.");
         }
         else if (entry.State == EntityState.Modified)
         {
             if (entry.Entity.CompanyId != activeCompanyId)
                 throw new InvalidOperationException($"Cross-tenant update rejected.");
         }
     }
     ```
   - This prevents any service from writing records across tenant boundaries even in the event of an application logic bug.

---

## 3. Database Schema & Entity Relationships

```mermaid
erDiagram
    COMPANIES ||--o{ COMPANY_USERS : employs
    USERS ||--o{ COMPANY_USERS : belongs_to
    USERS ||--o{ REFRESH_TOKENS : has
    COMPANIES ||--o{ LEADS : owns
    USERS ||--o{ LEADS : assigned_to
    LEADS ||--o{ MESSAGES : contains
    LEADS ||--o{ LEAD_ACTIVITIES : logs
    LEADS ||--o{ LEAD_COMMENTS : receives
    USERS ||--o{ LEAD_COMMENTS : authors
    COMPANIES ||--o{ WHATSAPP_ACCOUNTS : configures
    COMPANIES ||--o| COMPANY_USER_LIMITS : constrained_by
    ANNOUNCEMENTS ||--o{ ANNOUNCEMENT_COMPANY_TARGETS : targets
    ANNOUNCEMENTS ||--o{ USER_NOTIFICATIONS : materializes
    USERS ||--o{ USER_NOTIFICATIONS : receives

    COMPANIES {
        uuid CompanyId PK
        string CompanyName
        string CompanyCode UK
        int Status
        datetime CreatedAt
        datetime UpdatedAt
    }

    COMPANY_USER_LIMITS {
        uuid LimitId PK
        uuid CompanyId FK,UK
        int MaxAdmins
        int MaxEmployees
        datetime CreatedAt
        datetime UpdatedAt
    }

    ANNOUNCEMENTS {
        uuid AnnouncementId PK
        string Title
        string Body
        int Priority
        int Audience
        int TargetScope
        uuid CreatedByUserId FK
        datetime PublishedAt
        datetime ExpiresAt
        int Status
    }

    USER_NOTIFICATIONS {
        uuid NotificationId PK
        uuid AnnouncementId FK
        uuid UserId FK
        uuid CompanyId FK
        boolean IsRead
        datetime ReadAtUtc
        datetime CreatedAt
    }
```

---

## 4. Keys, Indexes, and Constraints Review

| Table | Index / Constraint | Columns | Type | Purpose |
|---|---|---|---|---|
| `Companies` | `PK_Companies` | `CompanyId` | Clustered PK | Primary Key |
| `Companies` | `IX_Companies_CompanyCode` | `CompanyCode` | Unique Index | Fast tenant lookup, case-insensitive collision prevention |
| `Users` | `PK_Users` | `UserId` | Clustered PK | Primary Key |
| `Users` | `IX_Users_Email` | `Email` | Unique Index | Fast authentication lookup, prevent duplicate user accounts |
| `CompanyUsers` | `PK_CompanyUsers` | `CompanyUserId` | Clustered PK | Primary Key |
| `CompanyUsers` | `IX_CompanyUsers_Company_User` | `CompanyId, UserId` | Unique Index | Ensure user is only enrolled once per company |
| `CompanyUsers` | `IX_CompanyUsers_Role_IsActive` | `CompanyId, Role, IsActive` | Filtered Index | High-speed active seat counting & limit enforcement |
| `Leads` | `IX_Leads_Company_Status` | `CompanyId, Status` | Index | High-speed Kanban and status filtering |
| `Leads` | `IX_Leads_Company_AssignedTo` | `CompanyId, AssignedToUserId` | Index | High-speed employee dashboard query filtering |
| `LeadActivities` | `IX_LeadActivities_Lead_Created` | `LeadId, CreatedAt DESC` | Index | Fast timeline pagination |
| `WhatsAppInbox` | `IX_WhatsAppInbox_Status_Received`| `Status, ReceivedAtUtc` | Index | Fast polling queue for background webhook worker |

---

## 5. Security & Migration Findings

1. **Missing Concurrency Token / Row Versioning:**
   - Currently, updating `CompanyProfile` or `Lead` status uses standard entity updates without optimistic concurrency tokens (`xmin` on PostgreSQL or `ConcurrencyToken` in EF Core). Under high concurrent load, two users editing the same lead can overwrite each other's changes without warning.
   - *Recommendation:* Introduce `byte[] ConcurrencyToken` or PostgreSQL `xmin` mapping on `Lead` and `CompanyUserLimits`.
2. **Missing Check Constraint on Role Deactivation:**
   - In `CompanyUsers`, there is no database-level constraint preventing the deactivation of the last active Company Admin.
   - *Recommendation:* Enforce this check inside `EmployeeService.SetEmployeeStatusAsync` within an atomic transaction.
3. **Database Migration Strategy:**
   - The dual-provider setup (Npgsql + Sqlite) requires EF Core migrations that generate clean SQL across both providers without provider-specific syntax errors.
   - All migrations must be idempotent, backwards-compatible, and accompanied by automated rollback drills.

