# Mini CRM — Enterprise Audit: Plan, DB Architecture Review & Test Matrix

**Date:** 2026-12-01/02 · **Branch:** `claude/minicrm-security-audit-e586dd` (based on `v16-qa-audit` @ `09951b3`)
**Scope:** backend (.NET 10 / EF Core / PostgreSQL 16), desktop app (Angular 22 / Electron), Nginx, WhatsApp Cloud API.

Status legend: **PASS** = executed and verified · **FIXED** = was broken, fixed in this change and re-verified ·
**GAP** = missing/incomplete, not implemented here · **BLOCKED** = could not be executed in this environment (reason given).

Evidence sources: `dotnet test backend/MiniCRM.slnx` (xUnit, SQLite in-memory integration host),
`npm run build` / `ng test` (Vitest), and a **local end-to-end run**: API on `localhost:5000` (SQLite) + Angular on
`localhost:4300`, driven in a real browser with a disposable `TEST-*` tenant created through the public API
(signed WhatsApp webhooks included). No production system, account or Meta Graph API endpoint was touched.

---

## 1. How the database works today

**Tenancy model.** Single database, shared schema, row-level tenancy. Every tenant-owned row carries `CompanyId`
(`ITenantEntity`). The tenant for a request comes **only** from the signed `company_id` JWT claim
(`TenantResolutionMiddleware`). `MiniCrmDbContext` then enforces isolation in two independent layers:

1. **Read path — global query filters** on `CompanyUser`, `Lead`, `Message`, `LeadActivity`, `LeadComment`,
   `WhatsAppAccount`, `UserNotification`: `!HasTenant || CompanyId == CurrentTenantCompanyId`.
   For **Employees** the filters additionally restrict `Lead` (and, through `x.Lead.AssignedToUserId`, its messages,
   activities and comments) to leads assigned to the caller (`RestrictedToUserId`).
2. **Write path — `SaveChanges` guard**: any added/modified `ITenantEntity` whose `CompanyId` differs from the active
   tenant throws (`Cross-tenant write rejected`).
3. **Schema level — composite foreign keys**: `Messages`, `LeadActivities`, `LeadComments` reference
   `Leads(CompanyId, LeadId)` (alternate key), so a child row physically cannot point at another tenant's lead.

Background work (`WhatsAppInboxProcessor`) runs **without** a tenant and resolves the company from
`WhatsAppAccounts.PhoneNumberId` (globally unique index) using explicit `IgnoreQueryFilters()` + `CompanyId` predicates.

**Concurrency.** `Leads.Version` is an EF concurrency token: every update/status/assignee/Kanban move checks
`ExpectedVersion` up front (→ 409) and again at `UPDATE … WHERE Version = @original` (→ 409 on races).
Each service call persists its lead change + activity rows in **one `SaveChanges`** (one implicit transaction).

**Constraints & delete behaviour (reviewed).**

| Table | Keys / unique | Delete behaviour | Verdict |
|---|---|---|---|
| Companies | PK, `CompanyCode` unique | cascades to tenant data | PASS (no company delete API exists) |
| Users | PK, `Email` unique | cascades CompanyUsers/RefreshTokens; `LeadComments.AuthorUser` = Restrict | PASS (no user delete API; Restrict protects comment history) |
| CompanyUsers | (CompanyId, UserId) unique | cascade | PASS |
| Leads | PK, AK (CompanyId, LeadId), (CompanyId, PhoneNumber) unique **filtered** `IS NOT NULL` | `AssignedToUser` SetNull | PASS |
| Messages | (CompanyId, WhatsAppMessageId) unique filtered | composite FK → Leads cascade | PASS (idempotency backstop) |
| WhatsAppAccounts | `PhoneNumberId` unique (global) | cascade | PASS (routing key) |
| CompanyUserLimits | `CompanyId` unique | cascade | PASS |

**Indexes vs queries.** Existing: Leads (CompanyId,Status), (CompanyId,AssignedToUserId), (CompanyId,CreatedAt);
Messages (CompanyId,LeadId,ReceivedAt); LeadActivities/LeadComments (CompanyId,LeadId,CreatedAt);
WhatsAppInbox (Status,ReceivedAtUtc); UserNotifications (UserId,IsRead); RefreshTokens TokenHash unique.

### Bottlenecks / risks found and what was done

| # | Finding | Action |
|---|---|---|
| DB-1 | Company-wide activity timeline / dashboard `ORDER BY CreatedAt` per tenant had no `(CompanyId, CreatedAt)` index on `LeadActivities` | **Added** `IX_LeadActivities_CompanyId_CreatedAt` |
| DB-2 | New notes feed needs `(CompanyId, CreatedAt)` on `LeadComments` | **Added** `IX_LeadComments_CompanyId_CreatedAt` |
| DB-3 | Lead list sort by last message had no index | **Added** `IX_Leads_CompanyId_LastMessageAt` |
| DB-4 | Inbound WhatsApp matching by `WhatsAppUserId` unindexed | **Added** `IX_Leads_CompanyId_WhatsAppUserId` |
| DB-5 | Login compares `lower("Email")` → sequential scan on Users | **Added** PostgreSQL expression index `IX_Users_Email_Lower` (raw SQL, Npgsql only) |
| DB-6 | `MaxAdmins/MaxEmployees` check-then-insert race (two concurrent creates both pass) | **Fixed**: per-company `pg_advisory_xact_lock` inside a transaction for create/reactivate (`EmployeeService.BeginSeatLockAsync`) |
| DB-7 | Concurrent duplicate phone / company code / account registration surfaced as **500** from unique indexes | **Fixed**: mapped to clean 400s (`DbUpdateException` handling) |
| DB-8 | Phone uniqueness check ran through the Employee-scoped filter → would miss a colleague's lead | **Fixed**: checks use `IgnoreQueryFilters()` + explicit `CompanyId` |
| DB-9 | `GetPlatformAnnouncementsAsync` loaded every `UserNotification` row to count them (grows announcements × users) | **Fixed**: counts aggregated in SQL |
| DB-10 | Company profile loaded all members + accounts to count them | **Fixed**: SQL `COUNT` projection |
| DB-11 | Failed inbox save left entities tracked → item stuck in `Processing` forever; crash mid-item never recovered | **Fixed** earlier in this branch (`ChangeTracker.Clear`, 5-min stale lease); `Failed` is now terminal |
| DB-12 | Lead search uses `lower(x) LIKE '%q%'` (non-sargable) | **Recommended** (not applied): `pg_trgm` GIN index on `CustomerName` once tenants exceed ~50k leads |
| DB-13 | `WhatsAppInbox.PayloadJson` and expired `RefreshTokens` are never purged | **Recommended**: nightly retention job (e.g. delete Processed inbox > 30 days, tokens expired > 30 days) |
| DB-14 | `CREATE INDEX` (non-concurrent) briefly blocks writes on the affected tables | Acceptable at current size; apply in a quiet window |

**Migration** `20261201180713_AddPerformanceIndexes` is strictly additive (5 indexes, no column/data change).
Generated PostgreSQL SQL (via `dotnet ef migrations script`):

```sql
START TRANSACTION;
CREATE INDEX "IX_Leads_CompanyId_LastMessageAt" ON "Leads" ("CompanyId", "LastMessageAt");
CREATE INDEX "IX_Leads_CompanyId_WhatsAppUserId" ON "Leads" ("CompanyId", "WhatsAppUserId");
CREATE INDEX "IX_LeadComments_CompanyId_CreatedAt" ON "LeadComments" ("CompanyId", "CreatedAt");
CREATE INDEX "IX_LeadActivities_CompanyId_CreatedAt" ON "LeadActivities" ("CompanyId", "CreatedAt");
CREATE INDEX IF NOT EXISTS "IX_Users_Email_Lower" ON "Users" (lower("Email"));
INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion") VALUES ('20261201180713_AddPerformanceIndexes', '10.0.15');
COMMIT;
```

---

## 2. Risk model (what can go wrong, ranked)

1. **Cross-tenant / cross-user data exposure** (RBAC, query filters, SignalR fan-out, export) — highest impact.
2. **Account takeover** (default credentials, brute force, refresh-token replay, plaintext secrets).
3. **Silent data loss / stuck processing** (webhook inbox, concurrent edits, duplicate leads).
4. **Misleading UI** (fabricated numbers/names, dead controls, wrong enum rendering) — erodes trust in the CRM.
5. **Operational** (secrets/config drift, migrations, Docker/PG behaviour not covered by SQLite tests).

---

## 3. Test matrix

### A. Build & automated suites

| ID | Check | Status | Evidence |
|---|---|---|---|
| T001 | Backend unit + integration tests | PASS | `dotnet test backend/MiniCRM.slnx -m:1 -nr:false` → **123 passed, 0 failed, 0 skipped** (24 integration + 99 unit) |
| T002 | `npm run build` (Angular prod + Electron `tsc`) | PASS | build output; Electron `tsc -p electron/tsconfig.electron.json` clean |
| T003 | `ng test` (Vitest) | PASS | **50 passed / 11 files, 0 failed** |
| T004 | Prod `index.html` has no `media="print"` / inline `<script>` (CSP-safe) | PASS | `dist/desktop-app/browser/index.html`: 1 external stylesheet + 1 module script, 0 inline |
| T005 | `environment.prod.ts` → `https://minicrm-jaimin.duckdns.org` | PASS | file inspected |
| T006 | The command `dotnet test backend/MiniCRM.sln` from the brief | FAIL (doc) | Solution file is `MiniCRM.slnx`; use that path |

### B. Persistence & reload (create → read → update → reload)

| ID | Entity / flow | Status | Evidence |
|---|---|---|---|
| T010 | Company + `CompanyUserLimits` provisioning | PASS | integration tests + local E2E (TEST tenant, limits 2/5) |
| T011 | Users / CompanyUsers create, deactivate (token revocation), seat limits | PASS | `EmployeeScopeAndRbac…`, existing suites |
| T012 | Seat-limit race under concurrency | FIXED / **BLOCKED (PG)** | advisory lock implemented; SQLite can't exercise it, Docker engine unavailable |
| T013 | Lead create / edit / status / assignee; `Version` bump; 409 on stale version | PASS | `LeadIntegrationTests`, `EmployeeScopeAndRbac…` |
| T014 | Kanban move persists + `KanbanMoved` activity | PASS | `KanbanAndCommentIntegrationTests`; local E2E activity feed shows "Moved on Kanban" |
| T015 | Comments + `CommentAdded` activity; company-wide feed | PASS | new `/api/v1/comments/recent` tests; local E2E |
| T016 | Announcements → per-user `UserNotifications`, read state | PASS | `AnnouncementServiceTests` (3 targeted pushes, real ids) |
| T017 | WhatsApp accounts, inbox items, messages | PASS | webhook + outbound integration tests; local E2E signed webhooks |
| T018 | Enum rendering after reload (REST sends names, SignalR numbers) | FIXED | activity labels and chat-bubble direction were always "unknown"; normalizers + spec |
| T019 | Lead list status filter on page N | FIXED | resets to page 1 |

### C. Roles

| ID | Role / check | Status | Evidence |
|---|---|---|---|
| T020 | PO login → `/me` → refresh → logout | PASS | `AuthIntegrationTests`; local E2E |
| T021 | Login page exposes no default credentials | PASS | local E2E DOM scan: no demo credentials |
| T022 | PO dashboard metrics are real | FIXED | "Sync health 99.8%" and "0 alerts" were hardcoded; now computed from inbox (unit test) |
| T023 | PO companies overview loads in packaged app | FIXED | used relative URL `/api/v1/platform/companies` (→ `app://minicrm`, no auth) → always empty |
| T024 | PO companies list "Admin" column | FIXED | showed invented `<code>@company.com`; API now returns real primary admin e-mail |
| T025 | PO provision / status / user limits / announcements | PASS | integration tests + local E2E |
| T026 | Admin/Employee blocked from `/platform/*` (403) and route guard | PASS | `EmployeeScopeAndRbac…` |
| T027 | PO blocked from company-admin endpoints; `X-Company-Id` cannot select a tenant | PASS | `EmployeeScopeAndRbac…` |
| T028 | Admin dashboard data is real | FIXED | static "Rachel S."/"Daniel Perez" cards, fake messages/notes/timeline replaced with API data |
| T029 | Admin leads: search, status, **assignee, date range, sorting**, pagination | FIXED | assignee/date/sort filters added (+spec) |
| T030 | Admin export (`POST /leads/export`) with formula-injection protection + save dialog | PASS / FIXED | dashboard "Export Excel" discarded the file; shared `exportAndSave` + visible errors |
| T031 | Admin employees, company profile, WhatsApp settings | PASS | local E2E + suites |
| T032 | Cross-tenant: admin B gets 404/empty on tenant A data | PASS | `CrossCompanyNegativeSecurityTests` |
| T033 | Employee sees/edits only assigned leads (list, detail, kanban, dashboard, comments, activities, messages) | PASS | `EmployeeScopeAndRbac…`; local E2E (3 of 9 leads visible) |
| T034 | Employee screens load with zero 403s | PASS | local E2E: every request on 7 screens returned 200/204 |
| T035 | Employee blocked: `/employees` (UI + API), export, WhatsApp accounts POST/PATCH, profile PUT, `/platform/*` | PASS | integration tests; UI redirect observed |
| T036 | Employee dashboard data is real | FIXED | fake follow-ups, goals (86/100…), deal values, "+12% vs last month", broken "Export My Leads" removed |
| T037 | Shell/sidebar has no dead or fake items | FIXED | "Messages 3" badge, "My Tasks", "CRM Health", "Billing", … removed; fake name fallbacks removed; real app version |
| T038 | Layout at 1920×1080, 1440×900, 1366×768 | PASS | local E2E: 0 elements overflow the viewport on the admin dashboard at all three |

### D. SignalR

| ID | Check | Status | Evidence |
|---|---|---|---|
| T040 | JWT over query string, `RequireCompanyMember` hub | PASS | `SignalRHubIntegrationTests` |
| T041 | Tenant isolation | PASS | same (company B receives nothing) |
| T042 | Lead events only to admins + assignee; no duplicate to admin assignee | PASS | `CrmHub` groups test; notification service routing |
| T043 | Announcements only to recipients, real NotificationId | PASS | `AnnouncementServiceTests` |
| T044 | Reconnect refetch | PASS (code) | `reconnected$` subscriptions in leads/kanban |

### E. WhatsApp

| ID | Check | Status | Evidence |
|---|---|---|---|
| T050 | GET verification, fail-closed without `VerifyToken` | PASS | `WhatsAppWebhookTests` |
| T051 | POST raw body + constant-time HMAC, fail-closed without `AppSecret` | PASS | same + local E2E signed payloads |
| T052 | Nginx `proxy_buffering off`, `proxy_request_buffering off`, signature header forwarded | PASS | `infrastructure/nginx/nginx.conf` |
| T053 | Inbox idempotency, retry, dead-letter, stale-lease recovery | PASS | unit tests |
| T054 | Routing by `PhoneNumberId`; unknown number never misrouted; partial payloads | FIXED | one unknown change no longer drops the valid ones |
| T055 | Suspended number is not routed | FIXED | account suspend/activate + processor check (unit + integration) |
| T056 | Lead matching for `+`-prefixed manual leads | FIXED | previously created duplicates; local E2E matched `+9198…` |
| T057 | Outbound reply via Graph API | FIXED (was GAP) | `POST /api/v1/leads/{id}/messages`, drawer composer; fake sender in tests; real Meta call **not** made |
| T058 | Access token encrypted at rest | FIXED | AES-256-GCM `enc:v1:`; legacy plaintext upgraded on use |
| T059 | Account edit / token rotate / suspend UI | FIXED (was GAP) | `PATCH /api/v1/whatsapp/accounts/{id}`, settings actions |
| T060 | Full webhook URL + setup instructions in UI | FIXED | settings shows `{apiBaseUrl}/api/v1/webhooks/whatsapp` + copy |
| T061 | Delivery/read status webhooks (`statuses[]`) shown in UI | GAP | ignored today; no message status column |
| T062 | Template messages (outside 24-h window), media send/download | GAP | free-form text only; 24-h error surfaced clearly |
| T063 | Live Meta round-trip against production | BLOCKED | requires Meta App Dashboard + real number; not performed by design |

### F. Live / environment

| ID | Check | Status | Reason |
|---|---|---|---|
| T070 | Live production API/UI per role (`minicrm-jaimin.duckdns.org`) | BLOCKED | No credentials are entered into a production host by the agent; verify with the checklist in the final report |
| T071 | Migrations + seat-lock on real PostgreSQL 16 | BLOCKED | Docker Desktop engine did not start in this session; SQL reviewed instead |
| T072 | Packaged Electron `.exe` smoke test | BLOCKED | not rebuilt/launched here; `tsc` + Angular prod build pass |
| T073 | Dashboards stay usable when one endpoint fails (prod regression: `GET /api/v1/comments/recent` → 404 on the not-yet-redeployed API blanked the whole Admin/Employee dashboard) | PASS | Sections load via `Promise.allSettled`; banner names only failed sections; KPIs show "—" not 0 if the summary fails; `getRecentComments` falls back to per-lead comments on 404. `admin-dashboard.component.spec.ts` + `leads.service.spec.ts` (59/59 frontend tests); verified in browser against the pre-714ad06 API build (Admin, Employee, Comments page) |
