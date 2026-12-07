# Mini CRM — Architectural Decision Records (ADR)

## ADR 001: Multi-Tenant Database Architecture & PostgreSQL Row-Level Security (RLS) Evaluation

### Status
**DECIDED** (Phase 0 & Confirmed in Phase 3)

### Context
Mini CRM is a multi-tenant Windows desktop application where multiple independent companies share a single centralized API and a shared PostgreSQL database. Company A must never read, modify, export, or receive Company B data.

Two primary architectural approaches were evaluated:
1. **Database-Level Row-Level Security (PostgreSQL RLS):** Define PostgreSQL security policies using `CREATE POLICY` and set session-level variables (e.g. `SET LOCAL app.current_tenant = '<company_id>'`) per connection/transaction.
2. **Application-Enforced Multi-Tenancy (EF Core Global Filters + Composite Keys + Write Interceptors):** Enforce tenant scoping at the ORM layer using request-scoped `ITenantContext`, dynamic EF Core global query filters on all `ITenantEntity` instances, composite foreign keys `(CompanyId, LeadId)` that prevent cross-tenant child persistence, and `SaveChangesAsync` write validation.

### Evaluation & Trade-Offs

| Evaluation Criterion | PostgreSQL RLS | Application-Enforced Isolation (Selected) |
| :--- | :--- | :--- |
| **Connection Pooling Compatibility** | High Risk. In ASP.NET Core with Npgsql connection pooling, pooled connections are reused across different HTTP requests. Leaking or failing to reset `SET LOCAL app.current_tenant` risks tenant cross-talk. | Low Risk. Tenant context is bound strictly to ASP.NET Core request/job `IServiceScope` and never relies on physical connection state. |
| **Background Jobs & Webhooks** | Fragile. Background tasks (e.g. WhatsApp webhook processing) operate outside HTTP requests and often process payloads with distinct tenants sequentially. Managing RLS switches per item introduces friction. | Clean. Request-scoped or queue-scoped `ITenantContext` can be cleanly instantiated and resolved per processed webhook payload. |
| **Auditability & Automated Testing** | Requires PostgreSQL superuser privileges to configure policies and can obscure application-level authorization bugs. | Highly testable via unit and integration tests using relational test doubles and Testcontainers without superuser DB hooks. |
| **Database Clients** | Relevant only if multiple external applications connect directly to PostgreSQL. Mini CRM's backend API is the **sole** authorized database client; desktop clients never connect to PostgreSQL directly. | Perfectly matched to the single modular monolith architecture. |

### Decision
**Adopt Application-Enforced Multi-Tenancy for V1; Defer PostgreSQL RLS.**

### Defense-in-Depth Implementation Rules
1. **Server-Verified Identity:** `ITenantContext` is populated strictly from authenticated JWT claims (`company_id`, `sub`, `role`) validated against active `CompanyUsers` membership. Client-supplied tenant IDs in headers, query parameters, or bodies are **never** trusted.
2. **Global Query Filters (fail closed):** Every entity implementing `ITenantEntity` has an active EF Core global query filter:
   `cu => HasTenant && cu.CompanyId == CurrentTenantCompanyId`
   With no active tenant (background workers, webhooks, anonymous or platform-owner requests) the filter returns **no rows**. The original `!HasTenant || ...` form failed open and returned every tenant's rows whenever the tenant context was empty; it was replaced on 2026-12-07.
3. **Write-Side Enforcer:** `MiniCrmDbContext.SaveChangesAsync` automatically intercepts added and modified entities:
   - Rejects any entity whose `CompanyId` mismatches the active `ITenantContext.CurrentCompanyId` with an `InvalidOperationException`.
   - Auto-populates `CompanyId` from the active tenant context when `CompanyId == Guid.Empty`.
   - With no active tenant, rejects any tenant entity whose `CompanyId == Guid.Empty` (system code must name the owning company explicitly).
4. **Composite Child Foreign Keys:** Child tables (`Messages`, `LeadComments`, `LeadActivities`) reference a unique composite key `(CompanyId, LeadId)` on `Leads`. PostgreSQL foreign key constraints physically reject any attempt to link a child record to another company's lead.
5. **Privileged Operations:** Unscoped administrative queries (e.g. Platform Owner management) must explicitly declare `IgnoreQueryFilters()` in dedicated, policy-protected application handlers.

