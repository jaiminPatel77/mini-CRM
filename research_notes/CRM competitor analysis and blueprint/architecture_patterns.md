# Production Architecture Patterns for a Multi-Tenant SaaS CRM (Angular 22 / ASP.NET Core 10 / SignalR / PostgreSQL), as of Dec 2026

Legend used throughout:
- **[VERIFIED]** = fetched and read from an official or primary source during this research session (Dec 2026).
- **[OFFICIAL-DOC, not re-fetched]** = an official doc URL the writer can cite. I did not re-read it this session (tool budget), so check exact wording before quoting it.
- **[RECOMMENDATION]** / **[INFERENCE]** = my architectural judgment, not a sourced fact.

---

## 0. Current project state (mini-CRM repo, branch claude/crm-competitor-analysis-22256d)

### Takeaway
The repo is already a .NET 10 LTS modular monolith on PostgreSQL 18 with an Angular 22.2 standalone front end inside Electron. Tenant isolation is enforced in the application layer (EF Core global query filters plus composite FKs), and RLS was explicitly deferred (ADR 001). The recommendations below mostly build on these decisions rather than replace them. The exceptions are RLS (add it as defense-in-depth), the fail-open tenant filter, and the lack of an outbox, job framework or custom-field model.

### Cited Findings
- Stack per README: Electron 45.2.3 desktop shell, Angular 22.2 (standalone, Signals, Reactive Forms), Tailwind v4, ASP.NET Core 10.0 LTS modular monolith with Minimal APIs, PostgreSQL 18-alpine, EF Core 10 + Npgsql, SignalR (WebSockets, SSE fallback), JWT HMAC-SHA256 with 15-min access tokens and 7-day rotated refresh tokens, PBKDF2 hashing, ClosedXML export, xUnit/Moq/WebApplicationFactory/Vitest — [README.md](README.md)
- Packages in csproj: Npgsql.EntityFrameworkCore.PostgreSQL 10.0.3, Microsoft.AspNetCore.OpenApi 10.0.9 (the built-in OpenAPI package is already in use), Microsoft.AspNetCore.Identity.EntityFrameworkCore 10.0.*, Serilog.AspNetCore 10.0.0, health checks. There is no Hangfire, Quartz, MassTransit, Wolverine, Redis, OpenTelemetry or Polly package — backend/src/*/*.csproj
- Projects: MiniCRM.Api (Endpoints, Hubs, Middleware), MiniCRM.Application (Auth, Comments, Companies, Dashboard, Employees, Kanban, Leads, Notifications, WhatsApp), MiniCRM.Domain, MiniCRM.Infrastructure. This is a layered "clean architecture" split, with modules as folders rather than separate assemblies — backend/src
- `@angular/core ^22.2.0`, `@angular/cdk ^22.2.7` — desktop-app/package.json
- ADR 001 decision: "Adopt Application-Enforced Multi-Tenancy for V1; Defer PostgreSQL RLS". It uses `ITenantContext` taken from JWT claims, global query filter `cu => !HasTenant || cu.CompanyId == CurrentTenantCompanyId`, `SaveChangesAsync` write enforcer, composite child FKs `(CompanyId, LeadId)`, and `IgnoreQueryFilters()` only in policy-protected platform-owner handlers — [docs/DECISIONS.md](docs/DECISIONS.md)
- Tenant key is `CompanyId` (uuid) on all tenant-owned entities. There is a single shared database — [docs/DATABASE.md](docs/DATABASE.md)
- The WhatsApp inbound webhook uses a durable inbox with HMAC-SHA256 and `CryptographicOperations.FixedTimeEquals`. An integer `Version` concurrency token produces 409 on conflict — [README.md](README.md)

### Inferences
- [INFERENCE] **Fail-open filter risk:** `!HasTenant || ...` returns ALL tenants' rows whenever the tenant context is not set (for example a background job or webhook handler that forgets to set it). A fail-closed default is safer: throw, or match nothing, when no tenant is set. Use an explicit, named bypass (EF Core 10 named filters, see Q1) for platform-owner queries.
- [INFERENCE] **Two ADR 001 rationale points are contradicted by primary docs.** (1) RLS policy administration is "the privilege of the table owner only", not superuser (see Q1, [VERIFIED]). (2) `SET LOCAL` / `set_config(..., true)` is transaction-scoped, so it does not leak across pooled connections. The leak risk applies to session-level `SET`. The ADR's choice is still defensible, but its stated reasons should be updated if RLS is revisited.
- [INFERENCE] The project is a desktop client talking to one central API. All server-side recommendations apply unchanged. Front-end advice applies to the Angular renderer inside Electron.

### Gaps
- I did not read the full DATABASE.md, the endpoint code, or the hub code, by design (brief skim only).

---

## 1. Multi-tenancy in PostgreSQL

### Takeaway
For a CRM, use a shared schema with a `tenant_id` column on every row, enforced at two layers: EF Core global query filters and PostgreSQL RLS with `FORCE ROW LEVEL SECURITY` under a non-owner, non-BYPASSRLS app role. Set the tenant per transaction with `set_config('app.tenant_id', ..., true)`. Keep a "dedicated database / stamp" tier for enterprise or regulated tenants. Treat Citus as a later scale-out option, distributed by `tenant_id`.

### Cited Findings
**PostgreSQL RLS (PostgreSQL 19 docs, "Current" as of Dec 2026) [VERIFIED]** — https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- After `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` with no policy, "a default-deny policy is used, meaning that no rows are visible or can be modified."
- "The table's owner is typically not subject to row security policies". Owners can opt in with `ALTER TABLE ... FORCE ROW LEVEL SECURITY`.
- Superusers and roles with `BYPASSRLS` "always bypass the row security system".
- Enabling RLS and adding policies is "always the privilege of the table owner only" (not superuser-only).
- Policies are permissive by default (OR-combined). `AS RESTRICTIVE` policies are AND-combined. `USING` filters visible/targeted rows. `WITH CHECK` validates inserted or updated rows. If `WITH CHECK` is omitted, it defaults to the `USING` expression.
- `TRUNCATE` and `REFERENCES` are not subject to RLS. "Referential integrity checks, such as unique or primary key constraints and foreign key references, always bypass row security". Watch for covert-channel leaks through unique constraints.
- `row_security = off` does not bypass RLS. Instead it raises an error if results would be filtered, which is useful for pg_dump-style backups.
- Performance: policies that look only at current-row values are "the simplest and best-performing case". Policy quals are applied before user predicates, except `leakproof` functions. Sub-SELECTs in policies can race under READ COMMITTED.
- Gap noted: the RLS doc page itself has no `current_setting()` example. The `current_setting('app.tenant_id')` pattern comes from community and vendor docs (see Gaps).

**PgBouncer transaction pooling [VERIFIED]** — https://www.pgbouncer.org/features.html
- In transaction pooling, `SET/RESET`, `LISTEN`, session-level advisory locks, SQL-level `PREPARE/DEALLOCATE`, `WITH HOLD` cursors and `LOAD` are "Never" supported. Protocol-level prepared plans ARE supported when `max_prepared_statements` is non-zero.
- The page does not mention `SET LOCAL`.

**Microsoft Azure Architecture Center: multitenant storage (updated 2026-11-19) [VERIFIED]** — https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data
- Shared multitenant DB: "highest density ... lowest financial cost". Its drawbacks are scale limits, noisy neighbors, per-tenant consumption metering, differing tenant requirements, and difficult schema customization.
- Sharding pattern: shards each hold one or more tenants. It "can scale to large numbers of tenants" but makes tenant-level config differences and customer-managed keys harder.
- Dedicated DB per tenant: higher cost. It needs automated provisioning because "manually deploying and managing the databases becomes overwhelming."
- Hybrid tiering is explicitly endorsed: "use a multitenant database for most of your tenants but deploy single-tenant stamps for tenants who pay more or who have unusual requirements". Model the solution as Deployment Stamps even when using shared or sharded DBs.
- Per-tenant restore: "In a shared database, restoring a single tenant might require you to restore the database to a separate resource and selectively recover that tenant's data."
- Antipatterns: table-per-tenant; "column-level tenant customization"; manual schema changes; a single schema-version dependency. Microsoft suggests instead "track custom data for each tenant in a dedicated table".
- On RLS: "you need to ensure that the user's identity and tenant identity are propagated ... into the data store with each query ... Many multitenant solutions don't use row-level security because of those complexities."
- Isolation triggers: tenant-owned encryption keys, individual backup and restore policies, data residency.

**EF Core 10 named query filters [VERIFIED]** — https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-10.0/whatsnew
- EF Core 10 shipped Nov 2025 as LTS, supported until Nov 10, 2028.
- `modelBuilder.Entity<Blog>().HasQueryFilter("SoftDeletionFilter", b => !b.IsDeleted).HasQueryFilter("TenantFilter", b => b.TenantId == tenantId);` and `context.Blogs.IgnoreQueryFilters(["SoftDeletionFilter"])`. Before EF 10, only one filter per entity type was possible.

**[OFFICIAL-DOC, not re-fetched]**
- `set_config(setting, value, is_local)`: with `is_local = true` the setting lasts only for the current transaction, equivalent to `SET LOCAL` — https://www.postgresql.org/docs/current/functions-admin.html
- Finbuckle.MultiTenant (tenant resolution strategies: host, route, header, claim; per-tenant options; EF Core integration) — https://www.finbuckle.com/MultiTenant
- Citus: distribute tables with `create_distributed_table('leads','tenant_id')` and co-locate all tenant tables on `tenant_id`. Reference tables hold shared lookups. Its multi-tenant SaaS tutorial covers this — https://docs.citusdata.com/en/stable/use_cases/multi_tenant.html. Citus also has "schema-based sharding" (Citus 12+) — https://docs.citusdata.com/en/stable/admin_guide/cluster_management.html
- AWS SaaS Lens (silo / pool / bridge models) — https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/saas-lens.html

### Inferences
- [RECOMMENDATION] **Model comparison for a CRM**
  - **Shared schema + `tenant_id` (pool):** best density, simplest migrations, works with Citus later. Risk is leakage through bugs, mitigated by RLS. Use as the default.
  - **Schema-per-tenant:** catalog bloat at thousands of tenants and N-times migration time. EF Core model caching per schema is awkward. Gains are modest. Avoid.
  - **DB-per-tenant (silo):** strongest isolation, per-tenant restore, per-tenant keys and region. Costly and needs automation. Offer it as an enterprise tier ("bridge"/hybrid), using the same schema and the same code, routed by a tenant catalog.
- [RECOMMENDATION] **RLS implementation recipe**
  1. Create the app role as NOT owner, NOBYPASSRLS, NOSUPERUSER. Run migrations with a separate owner role.
  2. On every tenant table: `ALTER TABLE ... ENABLE ROW LEVEL SECURITY; ALTER TABLE ... FORCE ROW LEVEL SECURITY;` and `CREATE POLICY tenant_isolation ON leads USING (tenant_id = current_setting('app.tenant_id', true)::uuid) WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);`. A missing setting returns NULL, so no rows match and the policy fails closed.
  3. In EF Core, set the tenant at transaction start with a `DbConnectionInterceptor` or `DbTransactionInterceptor`, or explicitly in a unit-of-work, using `SELECT set_config('app.tenant_id', @t, true)`. Every unit of work must therefore run in an explicit transaction.
  4. Keep the EF named `TenantFilter` too. It gives index-friendly predicates and clear SQL, and RLS becomes the safety net.
  5. Run platform-admin and cross-tenant jobs under a separate role with BYPASSRLS, in a separate connection string, and audit them.
  6. Put `tenant_id` first in composite PKs and indexes, e.g. `(tenant_id, id)` and `(tenant_id, owner_id, updated_at)`.
- [INFERENCE] Transaction-local settings (`SET LOCAL`/`set_config(...,true)`) reset at COMMIT/ROLLBACK, so they are compatible with Npgsql pooling and PgBouncer transaction mode, where session `SET` is "Never" supported. The PgBouncer page does not state this explicitly. Verify with an integration test.
- [RECOMMENDATION] **Scale path:** single primary + read replica → partition hot append-only tables (activities, audit, messages) by time → move large or enterprise tenants to dedicated DBs or stamps → Citus (row-based, distribution column `tenant_id`) only when one primary node is insufficient. Choose UUIDv7 or ULID keys now (PostgreSQL 18 adds native `uuidv7()` — OFFICIAL-DOC https://www.postgresql.org/docs/18/functions-uuid.html, not re-fetched) to keep B-tree locality.

### Gaps
- I did not fetch Citus, AWS SaaS Lens or Finbuckle pages this session. Their claims above are from known official doc locations and should be spot-checked.
- No primary benchmark found for RLS overhead. Overhead is usually negligible for simple `tenant_id = const` policies, but that is not sourced here.
- Notion, Figma and Shopify sharding blogs were not fetched. Known references: Figma "How Figma's databases team lived to tell the scale" (2024), Notion "Herding elephants: sharding Postgres" (2021), Shopify "pods". Verify URLs before citing.

---

## 2. Custom fields & custom objects

### Takeaway
Use a hybrid. Keep typed columns for core and system fields. Put tenant-defined custom fields in a `jsonb` column (e.g. `custom_fields`) on each core table, governed by a metadata table (`field_definitions`). Index it with a GIN index (`jsonb_path_ops`) and add per-tenant expression or partial indexes for hot fields. For "custom objects", store a generic `custom_records(tenant_id, object_def_id, data jsonb)` table. Avoid EAV for primary storage and avoid per-tenant DDL in a shared DB (a Microsoft antipattern).

### Cited Findings
- Microsoft antipattern: "Column-level tenant customization. Avoid schema updates that only apply to a single tenant ... consider revising your data model to track custom data for each tenant in a dedicated table." Also: "Ensure that you design for this requirement up front." [VERIFIED] — https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data
- EF Core 10 complex types can map to JSON with `b.ComplexProperty(c => c.ShippingAddress, c => c.ToJson())`. They support collections, optional complex types, structs (but not collections of structs), LINQ querying inside JSON, and `ExecuteUpdateAsync` on JSON properties (complex types only, not owned entities). Microsoft advises moving from owned entities to complex types for JSON [VERIFIED] — https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-10.0/whatsnew
- EF Core 10 translates parameterized collections into padded individual scalar parameters by default, controllable via `UseParameterizedCollectionMode` [VERIFIED] — same URL.
- [OFFICIAL-DOC, not re-fetched] JSONB indexing: the default `jsonb_ops` GIN supports `? ?| ?& @> @? @@`. `jsonb_path_ops` supports only `@> @? @@` but is smaller and faster. Expression B-tree indexes such as `CREATE INDEX ON t ((data->>'industry'))` support equality and range on a single key — https://www.postgresql.org/docs/current/datatype-json.html#JSON-INDEXING
- [OFFICIAL-DOC, not re-fetched] Generated columns (`GENERATED ALWAYS AS (...) STORED`; PG18 added VIRTUAL generated columns) — https://www.postgresql.org/docs/current/ddl-generated-columns.html
- [OFFICIAL-DOC, not re-fetched] Npgsql EF provider JSON mapping (jsonb, `ToJson`, `JsonDocument`/POCO mapping) — https://www.npgsql.org/efcore/mapping/json.html
- [OFFICIAL-DOC, not re-fetched] Salesforce stores custom fields in a shared "flex column" data table with metadata-driven pivot and index tables. Described in "The Force.com Multitenant Architecture" whitepaper (developer.salesforce.com; URL changes over time, verify).

### Inferences
- [RECOMMENDATION] **Comparison**
  - **EAV:** flexible and typed per value table, but joins explode for list views and reports, and validation is painful. Reject it for primary storage.
  - **JSONB:** one row read, GIN containment search, schema-less per tenant. Weaker typing, and statistics on keys are poor unless you add expression indexes or `CREATE STATISTICS`. Preferred.
  - **Flex columns (Salesforce):** pre-allocated `val0..valN` text columns plus a metadata pivot. Proven at extreme scale but needs heavy custom query-generation infrastructure. Overkill below Salesforce scale.
  - **Per-tenant DDL:** typed and fast, but migration chaos and catalog bloat in a shared DB. Acceptable only in the dedicated-DB tier.
- [RECOMMENDATION] **Schema direction**
  - `field_definitions(tenant_id, object_type, api_name, label, data_type, required, options jsonb, validation jsonb, is_indexed, is_searchable, fls_profile jsonb, version, created_at)`.
  - Store values as `leads.custom_fields jsonb NOT NULL DEFAULT '{}'`, keyed by immutable `api_name` (or field id), never by label.
  - Validate server-side against definitions. Use a JSON Schema generated from the definitions, or C# validators.
  - Indexing: one GIN `jsonb_path_ops` index per table for `@>` equality filters. For fields a tenant marks "filterable/sortable", create a partial expression index `CREATE INDEX CONCURRENTLY ... ON leads (((custom_fields->>'cf_region'))) WHERE tenant_id = '<id>'`, using a background job with a per-tenant index budget (e.g. max 10). Alternatively, push reporting to the analytics store (Q9).
  - Picklists: store option ids, not labels, so renames do not rewrite rows.
  - Field deletion: soft-delete the definition, then run an async `jsonb - 'key'` cleanup job.
- [RECOMMENDATION] Map `custom_fields` in EF Core as `JsonDocument` or `Dictionary<string, JsonElement>` (dynamic keys) rather than a ToJson complex type, because complex types assume a static CLR shape. Use raw SQL or `EF.Functions.JsonContains` (Npgsql) for filters.
- [RECOMMENDATION] **Custom objects:** `object_definitions` + `custom_records(tenant_id, object_def_id, id, owner_id, name, data jsonb, created_at, updated_at)` + `record_relations(tenant_id, from_type, from_id, to_type, to_id, relation_def_id)` for lookups and many-to-many.

### Gaps
- I did not verify current Npgsql-specific `ToJson` / complex-type JSON support on PostgreSQL for EF 10 (the whatsnew page shows SQL Server examples). Check https://www.npgsql.org/efcore/release-notes/10.0.html.

---

## 3. Authorization & Authentication

### Takeaway
Use RBAC (role → permissions) for "can do X on object type". Add a Salesforce-style record-access layer for "can see this record": org-wide default (private / public-read / public-read-write), then owner, then role hierarchy, then team or territory, then sharing rules and manual shares. Precompute access into a `record_shares` table, or use a SQL predicate on owner, team and hierarchy, applied in the EF query. Add field-level security from the field metadata. Use ASP.NET Core policy and resource-based authorization at the API edge. Keep identity in a standards-based IdP (OpenIddict self-hosted, or Keycloak or Entra External ID). Duende is fine but commercial.

### Cited Findings
- Duende IdentityServer: commercial. Community Edition is free for organizations under roughly USD 1M annual gross revenue, plus a capital threshold whose value I could not confirm. The CE key is valid one year, renewal requires continued eligibility, it is feature-equivalent to Enterprise, and redistribution needs a separate license — [Duende Community Edition](https://duendesoftware.com/products/communityedition), [Duende licensing docs](https://docs.duendesoftware.com/general/licensing/), [2020 CE launch post](https://blog.duendesoftware.com/posts/20201210_community_edition/). Duende IdentityServer v8 was announced June 2026 — [Duende blog](https://duendesoftware.com/blog/20260602-your-identity-your-terms-duendes-modular-identity-infrastructure-v8-release). Exact 2026 paid prices: unverified. A reseller lists from USD 5,635 (third-party, unconfirmed) — [ComponentSource](https://www.componentsource.com/product/identityserver/prices).
- [OFFICIAL-DOC, not re-fetched]
  - Resource-based authorization (`IAuthorizationService.AuthorizeAsync(user, resource, requirement)`) — https://learn.microsoft.com/aspnet/core/security/authorization/resourcebased
  - Policy-based authorization — https://learn.microsoft.com/aspnet/core/security/authorization/policies
  - Salesforce sharing model (OWD, role hierarchy, sharing rules, manual sharing, teams) — https://help.salesforce.com/s/articleView?id=sf.security_data_access.htm
  - OpenFGA (Zanzibar-style ReBAC, CNCF) — https://openfga.dev/docs
  - Google Zanzibar paper — https://research.google/pubs/zanzibar-googles-consistent-global-authorization-system/
  - OpenIddict (Apache-2.0 OIDC server for ASP.NET Core) — https://documentation.openiddict.com/
  - Keycloak (Apache-2.0, SAML + OIDC brokering, SCIM via extensions) — https://www.keycloak.org/documentation
  - Microsoft Entra External ID — https://learn.microsoft.com/entra/external-id/
  - ASP.NET Core Identity API endpoints (`MapIdentityApi`) issue bearer tokens but are not an OIDC server — https://learn.microsoft.com/aspnet/core/security/authentication/identity-api-authorization
  - SCIM 2.0 is RFC 7643/7644 — https://datatracker.ietf.org/doc/html/rfc7644

### Inferences
- [RECOMMENDATION] **Authorization layers**
  1. Tenant isolation (Q1).
  2. RBAC permissions such as `lead.read`, `lead.update`, `lead.export`, `workflow.manage`, held as claims or loaded from a cache keyed `(tenant, user, perm_version)`.
  3. Record access via a predicate builder that returns an `Expression<Func<Lead,bool>>`: `owner_id == me || owner_id IN subordinate_ids || team_id IN my_teams || EXISTS(record_shares where principal IN my_principals)`.
  4. Field-level security: strip or mask fields in the read DTO and reject writes to read-only fields, driven by `field_definitions.fls`.
  5. Action-level resource checks via `IAuthorizationService` for update and delete.
- [RECOMMENDATION] Store the role hierarchy as a closure table `role_ancestors(tenant_id, ancestor_role_id, descendant_role_id)` so "subordinates" is a single join. Invalidate the cached permission set on role or team change by bumping `tenant.perm_version`. Use HybridCache (Q9).
- [RECOMMENDATION] ReBAC (OpenFGA, SpiceDB) is worth adopting only when sharing graphs get complex (nested teams, external collaborators, per-record sharing at scale). It adds a second consistency domain. For a mid-market CRM, SQL-based sharing is simpler.
- [RECOMMENDATION] **AuthN**
  - Keep the current JWT (15 min) + rotating refresh tokens (with reuse detection).
  - Move token issuance to OpenIddict (free, in-process) or Keycloak (separate service, built-in SAML/OIDC brokering and MFA) when adding enterprise SSO.
  - Use per-tenant IdP config for SAML/OIDC SSO, with domain-based home-realm discovery.
  - Add SCIM 2.0 provisioning endpoints for enterprise plans.
  - MFA: TOTP + WebAuthn/passkeys.
  - For an Electron desktop client, use OIDC Authorization Code + PKCE through the system browser (RFC 8252) rather than an embedded password form. [INFERENCE]

### Gaps
- Duende current price list, the capital threshold, and whether v8 changed CE terms are unverified.
- I did not verify the Keycloak SCIM status (native vs extension) for 2026.

---

## 4. API architecture

### Takeaway
Use resource-oriented REST with Minimal APIs grouped per module. Version in the URL segment via Asp.Versioning. Use keyset (cursor) pagination, a constrained filter DSL compiled to parameterized SQL, `Idempotency-Key` on POSTs, RFC 9457 ProblemDetails, per-tenant partitioned rate limits, and the built-in Microsoft.AspNetCore.OpenApi document (already referenced in the repo).

### Cited Findings
- The repo already references Microsoft.AspNetCore.OpenApi 10.0.9 — backend csproj.
- [OFFICIAL-DOC, not re-fetched]
  - Built-in OpenAPI document generation (`AddOpenApi()`/`MapOpenApi()`) since .NET 9. .NET 10 added OpenAPI 3.1 support — https://learn.microsoft.com/aspnet/core/fundamentals/openapi/overview
  - Rate limiting middleware (`AddRateLimiter`, `PartitionedRateLimiter.Create`, fixed/sliding/token-bucket/concurrency limiters, `RequireRateLimiting`) — https://learn.microsoft.com/aspnet/core/performance/rate-limit
  - ProblemDetails (`AddProblemDetails`, `IExceptionHandler`) — https://learn.microsoft.com/aspnet/core/fundamentals/error-handling
  - RFC 9457 — https://www.rfc-editor.org/rfc/rfc9457
  - Asp.Versioning — https://github.com/dotnet/aspnet-api-versioning
  - IETF Idempotency-Key header draft — https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
  - Stripe idempotency design — https://docs.stripe.com/api/idempotent_requests

### Inferences
- [RECOMMENDATION] **Pagination:** use `?limit=50&cursor=<opaque base64 of (sort_value,id)>` and query `WHERE (tenant_id=$t) AND (updated_at,id) < ($v,$id) ORDER BY updated_at DESC, id DESC`. It needs a matching composite index. Offset pagination is allowed only for small admin lists.
- [RECOMMENDATION] **Filter DSL:** accept JSON `{ "and": [ {"field":"stage","op":"in","value":[...]}, {"field":"cf_region","op":"eq","value":"EU"} ] }` validated against a field allowlist and the custom-field metadata. Compile it to parameterized SQL or LINQ. Reuse the same AST for saved views, report filters, and workflow conditions (Q6).
- [RECOMMENDATION] **Idempotency:** add a table `idempotency_keys(tenant_id, key, request_hash, status, response_code, response_body, created_at)` with a unique `(tenant_id,key)`. Insert it in the same transaction as the business write. Return the stored response on replay and 422 if the request hash differs. Expire keys after 24h.
- [RECOMMENDATION] **Rate limiting:** use `PartitionedRateLimiter` keyed by `tenant_id` (token bucket per plan tier) plus a per-user sub-limit. Return 429 with `Retry-After`. The middleware is in-memory per instance, so multi-instance deployments need a gateway or Redis-backed limiter for global quotas. [INFERENCE]
- [RECOMMENDATION] **Concurrency:** expose the existing integer `Version` as an `ETag` and require `If-Match` on PATCH. Return 412 Precondition Failed, or keep 409.

### Gaps
- I did not re-verify .NET 10 OpenAPI 3.1 or the Asp.Versioning package's current status in 2026.

---

## 5. Background jobs & messaging

### Takeaway
Start with a transactional outbox in PostgreSQL plus a worker using `FOR UPDATE SKIP LOCKED`, and Hangfire (Open edition, LGPL, PostgreSQL storage via the community package) or Quartz.NET for scheduled and recurring jobs. Add a broker (RabbitMQ or Azure Service Bus) only when cross-service fan-out is needed. MassTransit v9 is now commercial. Wolverine (MIT, built-in PostgreSQL outbox) is the main OSS alternative.

### Cited Findings
- **MassTransit:** Massient, Inc. is "the new company behind the commercial release of MassTransit v9" [VERIFIED] — [MassTransit v9 announcement](https://masstransit.massient.com/introduction/v9-announcement). The NuGet listing for 9.x states MassTransit is a commercial product that must be licensed. Earlier versions (v8) remain under a permissive OSS license — [NuGet MassTransit 9.1.2](https://www.nuget.org/packages/MassTransit/9.1.2) (via search snippet). The announcement says pricing favors annual subscriptions, priced at the equivalent of ten monthly payments — search snippet of [announcement](https://masstransit.io/introduction/v9-announcement). Third-party estimate of ~USD 400/month or 4,000/year for SMB: unofficial — [Milan Jovanović](https://milanjovanovic.tech/blog/mediatr-and-masstransit-going-commercial-what-this-means-for-you). MediatR also went commercial (same source).
- **Hangfire pricing [VERIFIED]** — https://www.hangfire.io/pricing/
  - Open is free. Startup is USD 500/yr, Business USD 1,500/yr, Enterprise USD 4,500/yr or quote, all per organization.
  - Core is LGPL 3.0 for Open and Startup and EULA for Business and Enterprise.
  - Paid tiers unlock "Hangfire Pro extension libraries". Redis storage is in paid tiers only.
  - The pricing page lists SQL Server, Redis and In-Memory storages. PostgreSQL storage is a community package (Hangfire.PostgreSql, not on the pricing page; [OFFICIAL-DOC, not re-fetched] https://github.com/hangfire-postgres/Hangfire.PostgreSql).
- [OFFICIAL-DOC, not re-fetched]
  - Hangfire Pro features (batches, batch continuations; throttling in Hangfire.Throttling) — https://docs.hangfire.io/en/latest/background-methods/using-batches.html
  - Quartz.NET (Apache-2.0, ADO.NET job store with PostgreSQL, clustering) — https://www.quartz-scheduler.net/documentation/
  - .NET `BackgroundService` — https://learn.microsoft.com/dotnet/core/extensions/workers
  - Wolverine durable outbox with PostgreSQL (MIT) — https://wolverinefx.net/guide/durability/
  - PostgreSQL `SELECT ... FOR UPDATE SKIP LOCKED` ("can be used to avoid lock contention with multiple consumers accessing a queue-like table") — https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE
  - Transactional outbox pattern — https://microservices.io/patterns/data/transactional-outbox.html

### Inferences
- [RECOMMENDATION] **Outbox schema:** `outbox_messages(id uuid v7, tenant_id, type, payload jsonb, occurred_at, available_at, attempts, last_error, processed_at, lock_owner, locked_until)`. Write it in the same EF `SaveChanges` transaction as domain changes (via an interceptor that harvests domain events). The dispatcher loop is: `UPDATE ... SET locked_until=now()+'30s' WHERE id IN (SELECT id FROM outbox_messages WHERE processed_at IS NULL AND available_at<=now() ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED) RETURNING *`. Add `LISTEN/NOTIFY` as a wake-up hint (not through PgBouncer transaction mode; use a direct connection).
- [RECOMMENDATION] **Tool choice**
  - **Hangfire Open** (with Hangfire.PostgreSql): good dashboard, retries, recurring CRON. Batches and throttling are paid.
  - **Quartz.NET:** best for precise scheduling and calendars, fully OSS.
  - **Wolverine:** in-process mediator + outbox + durable local queues, MIT. A strong fit for a modular monolith.
  - **MassTransit v8:** stays OSS but frozen. Pin v8, or budget for v9.
  - Avoid making MediatR or MassTransit core dependencies without budgeting for licences. [INFERENCE]
- [RECOMMENDATION] **Broker:** start with none (outbox + Postgres queue). Add RabbitMQ or Azure Service Bus when extracting services. Kafka only for high-volume event streaming or CDC fan-out.

### Gaps
- The official Massient price list and the v8 end-of-support date were not retrievable (the announcement page did not state them).
- Hangfire Pro's exact feature list per tier was not shown on the pricing page.

---

## 6. Workflow automation engine design

### Takeaway
Build a purpose-built, durable "automation" module rather than embedding a general BPM engine. Triggers come from the transactional outbox (record events) and a scheduler (time-based). Conditions are a JSON rule AST shared with the filter DSL. Actions are idempotent executors. Wait/delay steps are persisted timers in a `workflow_timers` table polled with SKIP LOCKED. Every run is a persisted state machine with step logs, retries (Polly v8, exponential backoff with jitter), DLQ, per-tenant concurrency quotas, recursion guards, and immutable versioned definitions. Consider Temporal (self-hosted or Cloud) only if workflows become long, code-defined orchestrations. Elsa 3 suits a visual designer embedded in .NET.

### Cited Findings
- Temporal .NET SDK: `await Workflow.DelayAsync(TimeSpan.FromDays(3))`. Timers are persisted, so "even if your Worker or Temporal Service is down when the time period completes ... the Durable Timer call will resolve". Timers can pause for days or months. Workflow code must be deterministic, with no ordinary .NET timers [VERIFIED via search snippets of official docs] — [Temporal .NET timers](https://docs.temporal.io/develop/dotnet/workflows/timers), [Introducing Temporal .NET](https://temporal.io/blog/introducing-temporal-dotnet), [sdk-dotnet](https://github.com/temporalio/sdk-dotnet)
- Standard Webhooks' retry guidance (exponential backoff + jitter over ~3 days) is a reusable reference for action retries [VERIFIED] — see Q7.
- [OFFICIAL-DOC, not re-fetched]
  - Elsa Workflows 3 (MIT; .NET; visual designer; activities, bookmarks for long-running waits; triggers; persistence providers including PostgreSQL) — https://docs.elsaworkflows.io/
  - Workflow Core (lightweight, MIT) — https://github.com/danielgerlag/workflow-core
  - Azure Durable Functions (durable timers, orchestrator replay; Durable Task Scheduler) — https://learn.microsoft.com/azure/azure-functions/durable/durable-functions-timers
  - Polly v8 resilience pipelines (`ResiliencePipelineBuilder().AddRetry(new RetryStrategyOptions { BackoffType = DelayBackoffType.Exponential, UseJitter = true, MaxRetryAttempts = ... })`, circuit breaker, timeout, rate limiter; `Microsoft.Extensions.Resilience`) — https://www.pollydocs.org/strategies/retry.html
  - JsonLogic — https://jsonlogic.com/
  - NCalc — https://github.com/ncalc/ncalc
  - Salesforce Order of Execution (before-save flows → triggers → validation → after-save flows; recursion via re-evaluation limits) — https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_triggers_order_of_execution.htm
  - Debezium PostgreSQL connector (logical decoding via `pgoutput`) — https://debezium.io/documentation/reference/stable/connectors/postgresql.html
  - PostgreSQL logical replication — https://www.postgresql.org/docs/current/logical-replication.html
  - n8n queue mode (main + Redis/BullMQ + workers) — https://docs.n8n.io/hosting/scaling/queue-mode/
  - Elsa discussion on MassTransit v9 licensing affecting Elsa's integration — https://github.com/elsa-workflows/elsa-core/discussions/6583 (surfaced in search; not read)

### Inferences
[RECOMMENDATION] Reference design for the report writer:

**A. Data model**
- `workflow_definitions(tenant_id, id, key, name, object_type, status[draft|active|paused|archived], current_version_id)`
- `workflow_versions(id, definition_id, version int, graph jsonb, trigger jsonb, created_by, created_at, published_at)`. Immutable once published. Running instances pin `version_id`, so edits never mutate in-flight runs.
- `workflow_runs(tenant_id, id, version_id, trigger_event_id, record_type, record_id, status[pending|running|waiting|succeeded|failed|cancelled], current_step, context jsonb, depth int, correlation_id, started_at, finished_at)`, plus a unique `(version_id, trigger_event_id)` for trigger dedupe.
- `workflow_step_runs(run_id, step_id, attempt, status, input jsonb, output jsonb, error, started_at, finished_at, idempotency_key)`. This is the execution log/history UI.
- `workflow_timers(tenant_id, run_id, step_id, fire_at, status)`, indexed on `(status, fire_at)`. This is the durable delay ("wait 3 days", "wait until close_date - 7d").
- `workflow_dead_letters(run_id, step_id, error, payload, created_at)`.
- `enrollment` rules: an "allow re-enrollment" flag plus `workflow_enrollments(definition_id, record_id, last_enrolled_at)` (a HubSpot-style concept; HubSpot blog not verified).

**B. Triggers**
1. **Record events:** in the same DB transaction as the change, write the outbox events `lead.created`, `lead.updated` (with changed-field list and old/new values), `lead.stage_changed`, and so on. A trigger-matcher consumer loads the active definitions for `(tenant, object_type, event)` (cached) and evaluates trigger filters such as "field X changed to Y". On match it creates runs idempotently (unique on event id).
2. **Time-based:** a scheduler (Quartz or Hangfire recurring) runs per-tenant scans such as "date field relative" (e.g. 7 days before `close_date`). Scans use indexed queries and enqueue runs. Use outbox or CDC, not polling, for record events.
3. **Inbound webhooks / API / manual / form submit:** these enter through the same event pipe.
4. CDC (Debezium or logical replication) is an alternative for catching writes made outside the app (bulk SQL, imports). It adds ops burden. Prefer the app-level outbox, since the API is the sole DB writer here.

**C. Conditions**
- Use the same JSON AST as the API filter DSL (Q4): `{and:[{field,op,value}], or:[...]}` with typed operators per field data type, including custom fields, plus `changed`, `changed_to`, `changed_from`, `is_empty`, and relative dates. Evaluate in C# against the run's context snapshot.
- Allow JsonLogic or NCalc only for "formula" fields, sandboxed with no reflection and a timeout.
- Version condition schemas alongside the workflow version.

**D. Actions (executors)**
- Interface: `IActionExecutor { string Type; Task<ActionResult> ExecuteAsync(ActionContext ctx, JsonElement config, CancellationToken ct); }`.
- Built-ins: update field, create task, assign owner (round-robin), send email/WhatsApp template, send webhook, create record, add note, wait/delay, branch (if/else), call sub-workflow, notify user (SignalR).
- Each execution carries the idempotency key `run_id:step_id:attempt-agnostic`. External calls pass it downstream (e.g. as `Idempotency-Key`). Internal writes check `workflow_step_runs` before re-applying.

**E. Execution model**
- Run each step as a small job: claim → execute → persist output → schedule the next step (immediately or via a timer row) in one transaction. Workers poll `workflow_jobs` with SKIP LOCKED, or use Hangfire queues.
- Retries: Polly v8 inside the step for transient faults (exponential + jitter, e.g. 3 attempts). On exhaustion, use step-level re-scheduling with longer backoff (1m, 5m, 30m, 2h, 6h). After N attempts, mark the run failed, write a DLQ row, notify the admin, and allow "retry from step" in the UI.
- Classify errors: transient (retry), permanent (fail fast, e.g. 4xx validation), throttled (respect `Retry-After`).

**F. Loop and recursion prevention**
- Carry `depth` and `origin_run_id` in event metadata. Updates made by workflow actions emit events tagged `caused_by_run`. The trigger matcher skips if `depth > 3` or if the same definition already ran for the same record within the same causal chain.
- Add a per-record, per-definition rate cap (e.g. max 10 enrollments/hour) and a tenant-wide circuit breaker on runaway volume. Salesforce's order-of-execution recursion limits are a reference point.

**G. Per-tenant fairness**
- Partition job queues by tenant: a `tenant_id` column plus round-robin claiming (`ORDER BY tenant last_served_at`), or weighted fair queuing.
- Per-tenant concurrency limits (e.g. 5 concurrent runs on Starter, 50 on Enterprise) using a semaphore table or Redis.
- Per-tenant action quotas (emails per day). Separate queues for "slow" executors (webhooks, email) and "fast" ones (field updates).

**H. Observability**
- OpenTelemetry spans per run and step (`workflow.id`, `tenant.id`, `run.id`), metrics (runs started, failed, latency, queue depth per tenant), and a user-facing run history with step inputs and outputs (PII-redacted).

**I. Build vs buy**
- **Temporal:** strongest durability and versioning semantics, but it needs a Temporal cluster (or Cloud), and its determinism constraints mean tenant-authored low-code graphs must be interpreted inside a generic workflow.
- **Elsa 3:** gives an embeddable designer, but couples the domain model to Elsa's persistence and activity model.
- For a CRM with simple-to-medium automations, a custom engine on Postgres plus a job runner is common and controllable. Revisit Temporal if multi-week orchestrations with complex compensation appear.

### Gaps
- The HubSpot engineering blog posts on workflows (e.g. its workflow-engine architecture and per-customer rate limiting / "swimlanes" posts) were not fetched. Cite only after verifying.
- The n8n architecture and Salesforce Flow interview docs were not re-fetched this session.
- No primary source was fetched for Elsa 3 durability (bookmarks, timers) or its current version.

---

## 7. Webhook infrastructure

### Takeaway
Adopt the Standard Webhooks spec for outbound webhooks: `webhook-id`/`webhook-timestamp`/`webhook-signature`, `v1` HMAC-SHA256 over `id.timestamp.body` with `whsec_` secrets, multi-signature key rotation, exponential backoff + jitter for ~3 days, 410 = disable, a 15–30 s timeout, and egress through an SSRF-filtering proxy. Inbound webhooks: verify the signature on raw bytes, dedupe on the provider event id, persist to an inbox, return 2xx fast, then process asynchronously (the repo already does this for WhatsApp).

### Cited Findings
Standard Webhooks spec (v1.0.0, GitHub main) [VERIFIED] — https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md
- **Headers:** `webhook-id` (same across retries; use it as the idempotency key), `webhook-timestamp` (Unix seconds), `webhook-signature` (space-delimited list).
- **Signatures**
  - Symmetric `v1`: HMAC-SHA256 over `msg_id.timestamp.payload`, base64.
  - Asymmetric: the current page lists `v2a` (Ed25519 over the SHA-256 of `endpoint_id.msg_id.timestamp.payload`) and marks `v1a` deprecated. Note that this may differ from older copies of the spec.
- **Secrets:** symmetric secrets are 24–64 random bytes, base64, prefixed `whsec_`, and unique per endpoint. Asymmetric keys use `whsk_` (private) and `whpk_` (public).
- **Verification:** sign the exact bytes sent (re-serializing JSON breaks it), compare in constant time, check timestamp tolerance (no fixed window given), and store seen ids (example of ~5 minutes).
- **Key rotation:** sign with both old and new keys during the rotation window.
- **Payload:** keep under ~20 KB; prefer thin payloads.
- **Retry schedule example:** immediately, then 5s, 5m, 30m, 2h, 5h, 10h, 14h, 20h, 24h (~75.5h total), with jitter. Notify the consumer and consider disabling the endpoint on persistent failure.
- **Status codes:** 2xx = success. 3xx = failure (do not follow redirects). 410 = disable the endpoint. 429/502/504 = throttle. Honor `retry-after`. Timeout is 15–30 s.
- **SSRF:** route through a filtering proxy that blocks internal IP ranges (cites Stripe Smokescreen), and run workers in a private subnet.
- [OFFICIAL-DOC, not re-fetched]
  - Svix (reference implementation and design of a webhook service) — https://docs.svix.com/
  - OWASP SSRF Prevention Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html

### Inferences
- [RECOMMENDATION] **Tables**
  - `webhook_endpoints(tenant_id, id, url, secret_enc, event_types text[], status, failure_count, disabled_reason, created_at)`
  - `webhook_messages(tenant_id, id(msg_id), event_type, payload jsonb, created_at)`
  - `webhook_attempts(message_id, endpoint_id, attempt, status_code, response_snippet, duration_ms, next_attempt_at, created_at)`. Partition by month and keep 30–90 days.
- [RECOMMENDATION] **Delivery worker:** a separate process (first extraction candidate, Q10). Use `HttpClient` via `IHttpClientFactory` with a custom `SocketsHttpHandler.ConnectCallback` that resolves DNS and rejects private, link-local and metadata IPs (10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, ::1, fc00::/7) at connect time, which defeats DNS rebinding. Require HTTPS in production. Cap response read at e.g. 64 KB.
- [RECOMMENDATION] Per-endpoint circuit breaker and a per-tenant concurrency cap, so a slow customer endpoint does not starve others. Add a "replay" button and a delivery-log UI. Expose a test-send endpoint.
- [RECOMMENDATION] Inbound: keep the existing WhatsApp pattern (raw-body HMAC, `FixedTimeEquals`, inbox table with a unique `(provider, external_event_id)`, async processing). Generalize it into an `inbound_webhook_inbox` used by all integrations.

### Gaps
- The Svix architecture blog and the Stripe webhook docs were not fetched this session.

---

## 8. Real-time (SignalR)

### Takeaway
Scale out SignalR with either the Redis backplane (self-hosted, needs sticky sessions) or Azure SignalR Service (managed, no sticky sessions needed for the server side). Use groups `tenant:{id}`, `user:{id}`, `record:{type}:{id}`. Authenticate WebSockets with JWT via the `access_token` query string, read in `JwtBearerEvents.OnMessageReceived` for hub paths only. Publish hub notifications from the outbox dispatcher, not from inside request transactions.

### Cited Findings
- [OFFICIAL-DOC, not re-fetched]
  - SignalR scale-out: Redis backplane (`AddStackExchangeRedis`), sticky sessions required when scaling out unless using Azure SignalR Service or WebSockets-only with SkipNegotiation — https://learn.microsoft.com/aspnet/core/signalr/scale and https://learn.microsoft.com/aspnet/core/signalr/redis-backplane
  - SignalR authentication: bearer token in the `access_token` query string for WebSockets/SSE, `OnMessageReceived` — https://learn.microsoft.com/aspnet/core/signalr/authn-and-authz
  - Azure SignalR Service — https://learn.microsoft.com/azure/azure-signalr/signalr-overview
- README: the project already partitions SignalR "company channels" (per-tenant groups) — [README.md](README.md)

### Inferences
- [RECOMMENDATION] **Groups:** never trust client-requested group names. Join groups server-side in `OnConnectedAsync` from claims (tenant, user, teams). For record-level subscriptions (e.g. an open lead detail), authorize the record before `Groups.AddToGroupAsync`.
- [RECOMMENDATION] **Payloads:** send thin invalidation events (`{type:'lead.updated', id, version}`) and let clients refetch via the API, so field-level security and sharing rules apply. Do not push full records to tenant-wide groups.
- [RECOMMENDATION] Redact the `access_token` query string from request logs, since it appears in URLs. Keep access tokens short-lived. [INFERENCE]
- [RECOMMENDATION] Start on one instance. Add the Redis backplane (the same Redis also serves HybridCache L2) when running 2+ API instances. Choose Azure SignalR if on Azure and connection counts reach tens of thousands.

### Gaps
- I did not re-verify SignalR .NET 10-specific changes (e.g. stateful reconnect GA, built in .NET 8) this session.

---

## 9. Platform concerns: files, search, caching, reporting, audit, observability, backup/DR, security

### Takeaway
- **Files:** S3-compatible or Azure Blob via presigned or SAS URLs, with an async virus-scan quarantine.
- **Search:** PostgreSQL FTS + pg_trgm first. Move to OpenSearch, Typesense or Meilisearch only when you need cross-object relevance ranking, typo tolerance at scale, or search load must leave the primary.
- **Caching:** HybridCache (L1 + Redis L2), with tenant-prefixed keys and tag invalidation.
- **Reporting:** read replica → materialized/rollup tables → columnar store (ClickHouse, or DuckDB for embedded use).
- **Large tables:** partition activity and audit by time with pg_partman.
- **Audit:** an append-only app-level audit table.
- **Observability:** OpenTelemetry + Serilog, with .NET Aspire for local orchestration.
- **Backup:** pgBackRest or WAL-G PITR, or managed Postgres.
- **Security:** OWASP ASVS as the checklist.

### Cited Findings
- Microsoft: blob isolation by container, account, or shared container with path prefixes. "Consider the Valet Key pattern when you provide clients with access to Storage resources." Report aggregation across isolated tenants: "have each tenant's applications publish data to a centralized data warehouse." Per-tenant restore in a shared DB requires restoring elsewhere and extracting [VERIFIED] — https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data
- PostgreSQL 19 is the "Current" docs version as of Dec 2026. The repo runs PostgreSQL 18 [VERIFIED] — https://www.postgresql.org/docs/current/ddl-rowsecurity.html; README.
- [OFFICIAL-DOC, not re-fetched]
  - HybridCache (`Microsoft.Extensions.Caching.Hybrid`, GA in .NET 9; stampede protection; L1 in-memory + L2 `IDistributedCache`; tag-based invalidation) — https://learn.microsoft.com/aspnet/core/performance/caching/hybrid
  - Output caching with tag eviction — https://learn.microsoft.com/aspnet/core/performance/caching/output
  - PostgreSQL full-text search — https://www.postgresql.org/docs/current/textsearch.html
  - pg_trgm (GIN/GiST trigram indexes for `ILIKE`/similarity) — https://www.postgresql.org/docs/current/pgtrgm.html
  - Materialized views (`REFRESH MATERIALIZED VIEW CONCURRENTLY` requires a unique index) — https://www.postgresql.org/docs/current/sql-refreshmaterializedview.html
  - Declarative partitioning — https://www.postgresql.org/docs/current/ddl-partitioning.html
  - pg_partman — https://github.com/pgpartman/pg_partman
  - OpenTelemetry .NET — https://opentelemetry.io/docs/languages/dotnet/
  - .NET Aspire — https://learn.microsoft.com/dotnet/aspire/
  - Serilog OTLP sink — https://github.com/serilog/serilog-sinks-opentelemetry
  - pgBackRest — https://pgbackrest.org/
  - WAL-G — https://github.com/wal-g/wal-g
  - PostgreSQL PITR — https://www.postgresql.org/docs/current/continuous-archiving.html
  - OWASP ASVS 5.0 (released May 2025) — https://owasp.org/www-project-application-security-verification-standard/
  - S3 presigned URLs — https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html
  - ClamAV — https://docs.clamav.net/
  - ClickHouse — https://clickhouse.com/docs
  - DuckDB — https://duckdb.org/docs/

### Inferences
- [RECOMMENDATION] **Files:** `attachments(tenant_id, id, record_type, record_id, blob_key, filename, content_type, size, sha256, scan_status[pending|clean|infected], created_by)`. Use key prefix `t/{tenant_id}/{yyyy}/{id}`. The flow is: upload via a short-lived presigned PUT (size and type constrained) → object-created event → ClamAV or Defender for Storage scan → mark clean. Downloads use only presigned GETs (5 min) after an authorization check. Never serve user files from the app origin with sniffable content types.
- [RECOMMENDATION] **Search**
  - Phase 1: a `search_vector tsvector GENERATED ALWAYS AS (...) STORED` column on core objects with a GIN index, plus pg_trgm GIN on name, email and phone for fuzzy and prefix search. Scope everything by `tenant_id` (composite or partial indexes).
  - Move to OpenSearch or Typesense when you need global search across 10+ object types with typo tolerance and ranking, custom-field search across tenants, more than ~10M searchable rows per node, or when search QPS is affecting OLTP latency.
  - Index asynchronously from the outbox. Index per tenant with a `tenant_id` filter (shared index plus routing) rather than one index per tenant.
- [RECOMMENDATION] **Caching:** HybridCache for permission sets, field definitions, workflow definitions, pipeline and stage config, and tenant settings. Keys follow `t:{tenantId}:...`, with tags such as `tenant:{id}:fields`. Invalidate on write via tags, and broadcast to other nodes through Redis pub/sub. Do not cache record data that is subject to sharing rules unless the key includes the user.
- [RECOMMENDATION] **Reporting tiers**
  1. Dashboards query the read replica with keyset and aggregate queries.
  2. Per-tenant rollup tables (`daily_pipeline_stats`) refreshed by jobs, or incrementally updated from outbox events.
  3. A columnar store (ClickHouse; CDC via Debezium or outbox → Kafka/ClickPipes) for ad-hoc reports and large tenants.
  Materialized views are global, not per-tenant, so refreshes get heavy as data grows. Prefer rollup tables.
- [RECOMMENDATION] **Partitioning:** `activities`, `audit_log`, `messages`, `webhook_attempts`, `workflow_step_runs` use range partitioning by month on `created_at`, managed by pg_partman with retention. PK `(tenant_id, created_at, id)`, or `(id, created_at)`, since the partition key must be in the PK.
- [RECOMMENDATION] **Audit:** an application-level `audit_log(tenant_id, id, occurred_at, actor_id, actor_type[user|workflow|api_key|system], action, entity_type, entity_id, changes jsonb {field:[old,new]}, ip, user_agent, correlation_id)`, written in the same transaction from the EF `SaveChanges` interceptor. Make it append-only by granting the app role INSERT/SELECT only and REVOKE UPDATE/DELETE. Triggers catch out-of-band writes but lose actor context unless the actor is passed via `set_config`. Postgres has no native temporal tables (SQL:2011 system versioning is unsupported), so use history tables if record-version history is needed.
- [RECOMMENDATION] **Observability:** OpenTelemetry traces, metrics and logs (ASP.NET Core, HttpClient, Npgsql, EF Core instrumentation) → OTLP → Grafana/Tempo/Loki or Azure Monitor. Use Serilog with an enricher for `tenant_id`, `user_id` and `correlation_id`. .NET Aspire AppHost for local dev (Postgres, Redis, workers) and its dashboard. Add per-tenant SLO metrics (p95 latency, error rate, job lag).
- [RECOMMENDATION] **Backup/DR:** managed Postgres (Azure Flexible Server, AWS RDS/Aurora, or Crunchy/Neon) gives PITR typically ≥7–35 days. Self-hosting means pgBackRest with full/diff/incremental backups plus WAL archiving to object storage. Targets: RPO ≤ 5 min (WAL), RTO ≤ 1 h. Per-tenant restore means a PITR to a scratch instance then an export/import of the tenant's rows by `tenant_id`, so build and test a "tenant export/import" tool (the same tool serves GDPR export and tenant migration to a dedicated DB). Do quarterly restore drills.
- [RECOMMENDATION] **Security/GDPR**
  - TLS everywhere, disk encryption at rest (managed), and field-level encryption for secrets such as webhook secrets and OAuth tokens via ASP.NET Data Protection or a KMS.
  - Secrets in Key Vault or Secrets Manager.
  - DSAR export: a per-contact JSON/ZIP across objects, attachments and messages. Erasure: hard-delete or anonymize PII, and tombstone audit rows (keep the event, null the PII).
  - Data retention policies per tenant.
  - Use OWASP ASVS L2 as the acceptance checklist.

### Gaps
- No benchmark sources were fetched for the "when to move off Postgres FTS" thresholds. These are heuristic.
- The HybridCache tag-invalidation details for .NET 10 were not re-verified.

---

## 10. Modular monolith in .NET and extraction order

### Takeaway
Evolve the current layered solution into a modular monolith with explicit module boundaries. Each module (Identity/Tenancy, CRM Core [Leads/Contacts/Accounts/Deals], Activities/Timeline, Messaging [WhatsApp/Email], Automation, Integrations/Webhooks, Reporting, Search, Files, Notifications) owns its tables (a Postgres schema per module), exposes a public contracts assembly, and communicates via in-process integration events through the outbox. Extract to separate deployables in this order: webhook/communication delivery workers → workflow workers → search indexing → reporting/analytics.

### Cited Findings
- Repo structure is layered (Api / Application / Domain / Infrastructure) with feature folders under Application — backend/src.
- Microsoft: "Avoid committing to an architecture that might become increasingly complex ... keep your architecture as simple as possible, while still meeting your requirements"; use Deployment Stamps [VERIFIED] — https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data
- MediatR and MassTransit went commercial (licensing affects in-process mediator choice) — [Milan Jovanović blog](https://milanjovanovic.tech/blog/mediatr-and-masstransit-going-commercial-what-this-means-for-you); [MassTransit v9](https://masstransit.massient.com/introduction/v9-announcement) [VERIFIED for MassTransit].
- [OFFICIAL-DOC, not re-fetched]
  - Microsoft eShop reference / .NET microservices guidance — https://learn.microsoft.com/dotnet/architecture/microservices/
  - Vertical Slice Architecture (Jimmy Bogard) — https://www.jimmybogard.com/vertical-slice-architecture/
  - Wolverine as mediator + outbox — https://wolverinefx.net/

### Inferences
- [RECOMMENDATION] **Module rules**
  - One assembly per module: `Modules.X` plus `Modules.X.Contracts`.
  - No cross-module EF navigation.
  - Each module has its own `DbContext` and schema (`crm.leads`, `automation.workflow_runs`) on the same database.
  - Cross-module reads go through contracts (queries) or read-model copies.
  - Writes trigger outbox events.
  - Enforce boundaries with architecture tests (NetArchTest/ArchUnitNET).
- [RECOMMENDATION] **Vertical slices inside modules:** one endpoint + handler + validator + DTO per feature, which fits Minimal APIs (`MapGroup("/api/v1/leads")`). Avoid a generic repository layer over EF Core.
- [RECOMMENDATION] **Extraction order and rationale**
  1. Outbound delivery (webhooks, email/WhatsApp send): I/O-bound, failure-isolating, SSRF-sensitive (private subnet), scales independently.
  2. Automation workers: CPU and I/O bursts from tenants must not affect API latency. Same codebase, different host (`Worker` project) is often enough.
  3. Search indexer + search cluster.
  4. Reporting/analytics pipeline.
  Keep CRM core, identity and permissions in the monolith longest, since they have the highest transactional coupling.
- [INFERENCE] The "extraction" can first be a second host process from the same solution (API host + Worker host sharing modules), which gives most of the isolation benefit without a network boundary.

### Gaps
- No primary case-study source was fetched on extraction order. This is architectural judgment.

---

## 11. Angular front-end architecture (Angular 22 as of Dec 2026)

### Takeaway
Angular 22 (June 2026) is the active major; v21 is LTS until June 2027. Since v22, components default to OnPush. Signal Forms, `resource()`/`rxResource()`/`httpResource()` are stable, and HttpClient uses Fetch by default. Build the CRM as standalone, lazy-routed feature areas with signal-based stores (NgRx SignalStore), `httpResource` for reads, Signal Forms with metadata-driven rendering for custom fields, CDK drag-drop for Kanban, and CDK virtual scroll or a virtualized grid for large lists.

### Cited Findings
- **Angular release schedule [VERIFIED]** — https://angular.dev/reference/releases
  - v22 is Active (released 2026-06-03; active until 2027-06; LTS until 2028-06). v21 is LTS (released 2025-11-19; LTS ends 2027-06).
  - Site built at v22.3.2.
  - Cadence quoted on the page: "A major release every 12 months", with "4-6 minor releases for each major release". This conflicts with Angular's historical six-month cadence (v20 May 2025, v21 Nov 2025, v22 Jun 2026). Report as stated, and note that the next major (v23) timing is uncertain.
- **Angular 22.0 [VERIFIED secondary: Ninja Squad, a reputable Angular training firm]** — https://blog.ninja-squad.com/2026/06/03/what-is-new-angular-22.0
  - OnPush is the default change detection, and the old `Default` strategy is renamed `Eager`.
  - Signal Forms are stable.
  - `resource()`, `rxResource()`, `httpResource()` are stable.
  - HttpClient uses Fetch by default, `withFetch()` is deprecated, and upload progress is not supported with Fetch.
  - `@Service` decorator (shorthand for `@Injectable({providedIn:'root'})`). `injectAsync()` for lazy services. `debounced()` signals (experimental).
  - `strictTemplates` is on by default. Incremental hydration is the default SSR hydration strategy.
  - Requires TypeScript 6 (5.9 dropped). Node 20 is dropped.
- Zoneless status conflict: sources say zoneless became the default for new projects in v21, while Telerik claims v22 made Angular "Zoneless by default". Ninja Squad's v22 article does not state it. Weight of evidence: zoneless is the default for new apps since v21 (zone.js no longer included by default) — [InfoQ Angular 21](https://www.infoq.com/news/2025/11/angular-21-released); contra [Telerik](https://www.telerik.com/blogs/angular-22-evolution-modern-angular). Treat as: zoneless is stable and the default for new projects. Existing apps opt in via `provideZonelessChangeDetection()`.
- Angular v22 events page lists Signal Forms, async signals and Angular Aria as stabilized — https://angular.dev/events/v22 (search snippet).
- Repo uses `@angular/core ^22.2.0` and `@angular/cdk ^22.2.7`, with Reactive Forms per README.
- [OFFICIAL-DOC, not re-fetched]
  - NgRx SignalStore (`signalStore`, `withState`, `withComputed`, `withMethods`, `withEntities`, `rxMethod`) — https://ngrx.io/guide/signals/signal-store
  - CDK drag-drop (`cdkDropListGroup`, `cdkDropList`, `moveItemInArray`, `transferArrayItem`) — https://material.angular.dev/cdk/drag-drop/overview
  - CDK virtual scroll — https://material.angular.dev/cdk/scrolling/overview
  - Deferrable views `@defer` — https://angular.dev/guide/templates/defer
  - Built-in control flow `@if/@for/@switch` — https://angular.dev/guide/templates/control-flow
  - Signal Forms guide — https://angular.dev/guide/forms/signals
  - `httpResource` — https://angular.dev/guide/http/http-resource

### Inferences
- [RECOMMENDATION] **Structure:** use `app/core` (auth, tenant context, HTTP interceptors for ProblemDetails, SignalR service), `app/shared/ui` (design system), and `app/features/{leads,contacts,deals,kanban,automation,reports,settings}`, each lazy-loaded via `loadChildren` with route-level providers for its SignalStore. Use `@defer (on viewport)` for heavy widgets (charts, timeline, rich text).
- [RECOMMENDATION] **State:**
  - Use `httpResource` or `resource` for read-only, request-scoped data (detail pages, lookups).
  - Use NgRx SignalStore with `withEntities` for collections that receive SignalR updates (Kanban board, list views). SignalR invalidation events trigger `reload()` or an entity patch, with `version` checks against stale updates.
  - Apply optimistic Kanban moves, rolled back on 409/412.
- [RECOMMENDATION] **Metadata-driven forms:** fetch `field_definitions` → build a Signal Forms model and schema (validators from `required`, regex, min/max, picklist) → render through a `@switch (field.dataType)` component registry (text, number, currency, date, picklist, multi-picklist, lookup, user, formula read-only). Apply FLS (hidden or read-only) from server metadata. The current Reactive Forms work can migrate incrementally, since Signal Forms became stable in v22. [INFERENCE]
- [RECOMMENDATION] **Large lists:** server-side keyset paging + CDK virtual scroll (fixed row height) or a virtualized data grid (AG Grid Community / TanStack Table) for column-configurable list views. For Kanban, virtualize long columns or paginate each column ("load more"), since CDK drag-drop and virtual scroll combine imperfectly. [INFERENCE: known community limitation, not sourced here]
- [RECOMMENDATION] Explicitly mark existing components that rely on implicit Default change detection with `ChangeDetectionStrategy.Eager`, or convert them to signals, because v22 changed the default to OnPush.

### Gaps
- No official blog.angular.dev v22 announcement was retrieved. Zoneless-default timing rests on secondary sources that conflict with each other.
- The current NgRx version and SignalStore API changes in 2026 were not verified.
- The CDK drag-drop + virtual scroll compatibility status in v22 was not verified.
- The "major release every 12 months" statement on angular.dev conflicts with historical practice and should be checked before it is asserted in the report.
