# MINI CRM — V13 ENTERPRISE QUALITY, SECURITY & PLATFORM CONTROLS

## Instructions for Antigravity — Existing application, not a new build

### Role
Act as a principal software architect, senior Angular/Electron engineer, ASP.NET Core/PostgreSQL engineer, database architect, experienced product manager, accessibility/UX reviewer, professional QA engineer, and authorized application-security tester.

You are working on an **existing, already implemented Mini CRM**. The goal is to identify and fix real gaps, raise maintainability and security, and implement **two explicitly approved features**: targeted Platform Owner announcements and company-specific Admin/Employee limits.

**Do not create a new project, replace the codebase, erase real data, or claim that unexecuted tests passed.** Review the current project state and existing architectural decisions before changing anything. The V5 master specification and approved UI images remain the product requirements. This V13 specification governs the next quality-and-feature milestone; it does not override existing secure business rules.

### Required working mode

1. Begin with **discovery and an evidence-backed audit**, not code generation.
2. Inventory all routes, components, state stores, APIs, auth policies, entities, migrations, workers, SignalR hubs, tests, Electron IPC methods, and installer features.
3. Open the **real application UI** in a supported local browser/desktop environment and capture its state for the three roles. Use the installed Electron executable for native features when Windows GUI access is available.
4. Create a requirements-to-implementation traceability matrix: each approved V1 requirement, location in source, UI path, API/database dependency, actual test evidence, status (PASS, FAIL, MISSING, BLOCKED, NOT RUN).
5. Produce a prioritized implementation plan and a backup/migration safety plan. **Wait for approval before implementing the new schema or the new features.** After approval, fix in-scope verified issues and proceed through agreed work packages with GUI verification and regression tests. Request separate approval for destructive, production-facing, broad-scope, or potentially breaking changes.
6. Never issue an unqualified “all tests pass” or “perfect” verdict. Disclose exactly what was exercised and what remains untested.

## A. VERIFIED SCREENSHOT-BASED AUDIT INPUTS (investigate; do not assume root causes)

The user provided screenshots of the Platform Owner, Company Admin, and Employee dashboards. At minimum investigate the following:

- Platform Owner: **Total Companies 7** but Companies Overview shows **“No companies provisioned yet.”** Determine whether filters, stale fetches, authorization, response shape, errors, or mock widgets are responsible.
- Platform Owner: tenant growth chart displays **248** companies while KPI displays **7**. Remove sample growth data from production and use correctly scoped historical data, or a truthful no-history state.
- Platform Owner: **4** WhatsApp accounts in KPI but a separate integration tile references **394**. Establish which value is persisted and valid; do not display unsupported metadata.
- Platform Owner: pending/in-progress/completed provisioning, issue queue, integrations and audit events could contain hardcoded sample data. Verify provenance and scope individually, not by visual appearance.
- Company Admin: KPI trend percentages look generic/repeated. Check all calculations, date ranges and backend sources; if comparison history is unavailable, omit the percentage, not the base count.
- Company Admin: a lead name contains a literal HTML/script test string. Determine whether it is safely escaped (which is good) and test every other rendering surface: Kanban, comments, timeline, notifications, native desktop notifications, exports. Never execute untrusted HTML.
- Employee: follow-up tasks, messages, performance and Kanban preview must correspond to actual permitted records. If the features have no backing data, remove misleading sample records and propose genuine implementation.
- Sidebar: hover/focus/active styles are visually ambiguous; some menu items appear selected simultaneously. Inspect route matching, RouterLinkActive, role-specific menus, hover state and keyboard navigation.
- Confirm whether API Online and Live Sync indicators reflect actual health/authenticated connection state. Never turn them green by default.
- Investigate previous reports of provisioning toast showing `undefined` and inability to log in as a newly provisioned company administrator, whether or not currently reproducible.

Screenshot findings are **observations**, not source-code diagnoses. Record evidence and root cause before modifying code.

## B. NON-NEGOTIABLE DATA DISPLAY CONTRACT

Implement consistent UI state semantics for every API-backed component:

- **Loading:** show a skeleton or progress state, not a fabricated zero.
- **Success + zero real records:** show zero with an accurate explanatory empty state.
- **Success + valid records:** render actual authorized, server-returned data.
- **Missing/invalid field:** show “Not available” or omit the specific metric with clear context; never invent a value.
- **API/network/auth error:** show failure/retry state; do not reuse stale data as though it were current. If intentionally showing cached data, label it as stale with the last-updated time.
- **Unavailable feature:** remove fake affordances; label as unavailable or omit until implemented.
- **Date-range comparisons:** require a valid numerator, denominator and comparable date windows; do not calculate percentages from arbitrary constants.
- **Unavailable historical growth:** do not fabricate charts. Display a clear data-unavailable state.
- **Status counts:** use the same normalized server-defined status enum and query semantics in dashboard, lead table and Kanban.
- **Company-specific widgets:** respect active tenant, role, assigned-lead visibility policy, dates and permissions.
- **Platform Owner aggregates:** may show authorized metadata and totals but may not expose tenant-private message content by default.
- **No seeded demo content in production.** Test fixtures must be clearly isolated in development/staging databases.

Add automated assertions, contract tests and GUI evidence that the displayed values match real API/database results, including 0, null, partially populated, invalid, stale, huge and error cases.

## C. SIDEBAR, NAVIGATION AND DESIGN QUALITY

Review shared Angular shell, menu configuration, router and styling. Implement:

- Exactly **one active route indication** for the current navigational destination (except intentionally expanded parent groups, which must look visually distinct).
- `routerLinkActive`/URL matching configured appropriately, including exact-match boundaries, dynamic routes and nested children.
- Visually distinguish `active`, `hover`, `focus-visible`, `disabled`, `expanded` and `loading` states.
- Correct navigation permissions for Platform Owner, Company Admin and Employee.
- Active selection persists after direct URL loads, refresh, back/forward and role switching.
- Consistent focus/keyboard behavior; accessible names and adequate contrast.
- Correct responsive and desktop window handling at 1280x720, 1366x768, 1440x900, 1920x1080 and scaled Windows display settings.
- Shared design tokens, icon system, spacing, typography and reusable components. Preserve the approved reference design without inventing fake widgets.
- All quick-action buttons and row links must navigate to implemented functionality and give meaningful errors if unavailable.

Take a screenshot of each role and main route at controlled viewport sizes, compare with approved references, fix visible discrepancies, and repeat.

## D. NEW FEATURE 1 — PLATFORM OWNER ANNOUNCEMENTS & USER NOTIFICATIONS (APPROVED)

### User-facing workflow

Add a Platform Owner **Announcements** management page and a bell-based **Notification Center** for recipients. The Platform Owner can compose and publish an announcement targeted to:

- **Companies:** All active companies OR selected active companies.
- **Audience:** Company Admins only, Employees only, OR Both.
- **Priority:** Information, Warning, Critical (distinct from audience).

Include title, body, optional expiry, audience and company selection, eligible-recipient count preview, confirmation before publishing, publish time, creator and audit trail. A simple draft state is optional if consistent with existing conventions; no scheduling, attachments, reactions or message threads in V1.

**Notification delivery must be in-app and persistent.** Show unread count and list; allow read, mark all read, detail view and read timestamps. A Windows native toast is an optional enhancement requiring permission and native testing. These notifications are **not WhatsApp messages** and must never trigger WhatsApp sends.

### Recommended database model (adapt to existing conventions after audit)

- `Announcements`: `Id`, `Title`, `Body`, `Priority`, `Audience`, `TargetScope`, `CreatedByUserId`, `CreatedAt`, `PublishedAt`, `ExpiresAt`, `Status`.
- `AnnouncementCompanyTargets`: `AnnouncementId`, `CompanyId`, unique composite key; used for selected-company targeting.
- `UserNotifications`: `Id`, `AnnouncementId`, `CompanyId`, `UserId`, `DeliveredAt`, `ReadAt`, `CreatedAt` with unique `(AnnouncementId, UserId)` and verified same-company membership at publish.
- `PlatformAuditLogs` or the existing appropriate append-only audit mechanism for creator, target, priority, recipient count and publication event.

Do not overwrite or merge unrelated `LeadComments`, `LeadActivities` or `Messages` with platform announcements. Avoid storing a redundant unread count as the source of truth; calculate it from deliveries or maintain a verified consistent projection.

### Security/logic rules

- Only Platform Owner may compose/publish platform announcements.
- Recipient population is resolved server-side at publication time, from active companies and active Admin/Employee memberships. The frontend cannot grant itself another audience or company.
- Use a **snapshot of recipients at publication time**. Explain implications for later-joined employees; do not retroactively expose old announcements without an explicit product decision.
- Each Company Admin/Employee may query and mark read **only their own** notification rows. Backend must reject access to other recipients and other tenants, even with tampered IDs.
- When a company or user becomes inactive, authorization must be re-evaluated; do not continue pushing its private notifications.
- HTML/script from title/body must be safely rendered as text; validate size and content. Apply rate limits and audit publication.
- Persist notification rows successfully **before** emitting SignalR events; send minimal event metadata to intended authenticated users (e.g., `notificationId`), then fetch authorized details.
- Ensure new connections and reconnecting desktop clients load missed notifications from PostgreSQL.
- If delivery to many users is large, use a durable outbox/batch strategy to avoid partial publication and long HTTP timeouts. Define retry and idempotency behavior.
- Platform Owner can inspect delivery counts/aggregate read status only as explicitly authorized; avoid unnecessary disclosure of employee private data.

### Suggested APIs (adapt to existing versioned routes)

- `POST /api/v1/platform/announcements/preview` — eligible target count, authenticated owner only.
- `POST /api/v1/platform/announcements/publish` — validate, persist and dispatch.
- `GET /api/v1/platform/announcements` — owner audit/list.
- `GET /api/v1/notifications` — own notifications, paginated.
- `GET /api/v1/notifications/unread-count` — own count.
- `PATCH /api/v1/notifications/{id}/read` — own row only.
- `POST /api/v1/notifications/mark-all-read` — own rows only.

### Mandatory GUI/API/database tests

Test every combination of audience `Admin`, `Employee`, `Both` x company target `All`, `Selected`; recipient deactivation; member added after publish; expiry; duplicate publish retries; invalid/null title; oversized body; literal script strings; disconnected recipients; reconnect; read/unread and mark-all; simultaneous logins; wrong-company and wrong-user IDs; Employee attempting to publish; and direct API calls with tampered identities. Verify one recipient does not see another's notification.

## E. NEW FEATURE 2 — COMPANY ADMIN AND EMPLOYEE ACCOUNT LIMITS (APPROVED)

### Platform Owner experience

On company creation and Company Detail, include separate configurable limits:

- Maximum active Company Admin memberships.
- Maximum active Employee memberships.

Display `Admins: current/max` and `Employees: current/max`, plus remaining capacity and a truthful “unlimited” state if the owner explicitly chose that policy. Show a clear warning before changing limits and record who changed them.

Company Admin sees their own usage and limits but **cannot edit limits**. On adding an employee/admin or attempting to re-enable/change role, show actionable error states when the company is at its limit.

### Database and authorization recommendation

Use `CompanyUserLimits` or equivalent with:

- `CompanyId` (primary key and FK), `MaxAdmins`, `MaxEmployees`, `UpdatedByUserId`, `UpdatedAt`, concurrency token.

Prefer explicit policy for each company. For existing companies, perform a backwards-compatible migration and present unset limits transparently until the Platform Owner configures them. Do not silently lock out users or invent default caps.

Enforce using the actual `CompanyUsers` active memberships and user active state as specified in a documented counting policy. The first Admin counts. A role change from Employee to Admin must adjust both counts. Deactivation frees a slot, reactivation consumes one. Changing the company limits must not delete users or reduce effective active Admin count below one.

All paths must check limits: company provision, new Admin, employee creation, reactivation, changing role, accepting a pending account (if supported), bulk imports (if supported), and any existing alternative endpoints. **The frontend UI alone cannot enforce limits.**

### Concurrent account creation safety

Perform count, authorization and write **in a transaction that serializes membership changes for a company** (for example locking the company limits row with `FOR UPDATE`, with a documented deadlock/retry policy). Concurrent requests cannot both consume a single remaining slot. Confirm this behavior with real PostgreSQL tests. Do not assume count-then-insert is safe without locking.

### Limit lowering rule

By default reject lowering a limit below current active usage; explain the affected count and required remediation. No automatic deactivation/deletion. Never allow loss of the last active Company Admin. Only the authenticated Platform Owner can change limits.

### Suggested APIs

- `GET /api/v1/platform/companies/{id}/user-limits`
- `PUT /api/v1/platform/companies/{id}/user-limits`
- `GET /api/v1/company/user-capacity`
- Existing user provisioning/activation/role-change APIs must enforce these limits and return a machine-readable conflict response when exceeded.

### Mandatory tests

Test zero employees allowed, one Admin minimum, existing companies with unspecified limits, below/at/above cap, role changes in both directions, activate/deactivate, concurrent creations, company deletion/deactivation if supported, attempted changes by Company Admin and Employee, tampered `CompanyId`, duplicate account creation, and migration without data loss.

**Company limits are independent configuration, not subscriptions or billing. Do not implement payments/plans/entitlements.**

## F. FULL PROFESSIONAL CODE REVIEW

Review **all application code**, not only new modules. Identify actual issues with file paths, symbols, reproducible evidence and impact. Include:

- Angular: typed API contracts; normalized status enum; route guards and actual server enforcement; Signals/state consistency; duplicate subscriptions/memory leaks; error/loading states; change detection; accessibility; styles; no mock production data; no unsafe `innerHTML` or DOM APIs; safe URL handling; performance; virtualization/pagination; correct refresh/reconnect.
- Electron: current supported version; context isolation; sandbox; disabled Node integration; restrictive Content Security Policy; minimal validated preload/IPC; blocked unexpected navigation/windows; scoped save-file APIs; safe local credential storage; signed update strategy; no secrets in renderer. Follow the Electron security checklist.
- ASP.NET Core: clear layers, DI lifetimes, auth policies, token rotation/revocation, DTO validation, server-side scopes, consistent ProblemDetails, cancellation tokens, async flows, transaction boundaries, optimistic concurrency, structured privacy-safe logging, rate limits, background worker recovery.
- EF Core/PostgreSQL: schema inventory, migration chain, indexes and EXPLAIN for slow queries, composite FKs for tenant-owned relationships, duplicate constraints, timestamps, scoped DbContext, audit integrity, parameterization, execution paths bypassing global filters, bulk operations/raw SQL, concurrency handling, safe backup and restore.
- Webhooks/SignalR: verified Meta signature and account routing, durable inbox, idempotency, out-of-order message handling, publish only after commit, authenticated groups and per-user delivery. SignalR groups are NOT an authorization boundary.
- Excel: tenant-scoped server-side export, selected-record ownership, spreadsheet formula safety, Electron native save behavior.
- Testability/maintenance: modular responsibility, avoid needless abstractions, consistent naming, no dead code, no giant components/services, no silent catches, no magic constants and no ignored exceptions. Refactor incrementally with targeted tests.

Classify each finding: P0 Security/Data Loss, P1 Broken Core Workflow, P2 Usability/Correctness, P3 Polish. Do not rewrite an entire working module merely for stylistic preferences.

## G. SECURITY THREAT MODEL AND DEFENSE-IN-DEPTH VERIFICATION

Test **only the owner's authorized local/staging Mini CRM systems and synthetic data**. No scanning or attempting access to third-party infrastructure. Base verification on OWASP ASVS 5.0, OWASP API Top 10, official Electron security guidance and ASP.NET Core auth guidance.

Explicit tests:

- Tamper `CompanyId`, `UserId`, `LeadId`, `MessageId`, `AnnouncementId`, `NotificationId` and account role in body, query, path and headers; verify no unauthorized read, write, export or event delivery.
- Company A and B have identically numbered-looking records/phones; ensure no scope confusion.
- Role escalation attempts (Employee to Admin, Admin to Platform Owner); disabled user/membership/company; revoked tokens; replayed refresh token; password reset; brute-force limits.
- Object-level and property-level authorization (mass assignment). Test update DTOs cannot alter protected owner fields, status without required permission, member limits, or message ownership.
- HTML/script injection in customer name, comments, notifications, timeline and exported Excel; no execution or privilege changes.
- SQL injection resistance (parameterization), excess request size, pagination limits, invalid UTF-8/Unicode handling, error detail leakage.
- SignalR group join/authentication/revocation; subscriptions after reconnect; no cross-tenant payload leakage.
- Webhook signature failure, unknown account, retries, invalid event, replay and raw payload retention.
- Secrets only in server environment/secret manager; least-privilege DB service account; protected backups and logs; TLS; key rotation plan; secret scanning.
- Consider PostgreSQL Row-Level Security only after reviewing pooling and privileged database roles. Test policy enforcement using the actual runtime database role; do not assume RLS protects table owners or superusers.

Remediate findings. An independent security assessment is recommended before commercial rollout; never promise an "unhackable" application.

## H. END-TO-END REAL GUI TEST MATRIX — ALL ROLES AND PHASES

Use a **clean, disposable PostgreSQL test database**, not customer production records. Seed two independent companies with distinct Admins and Employees. Launch the real API, browser or Electron UI, and the packaged Windows executable where supported.

Cover:

1. First-run / login / logout / refresh / account lockout / session expiry / restart.
2. Platform Owner creates Company A and its first Admin; verify toast, DB, logout, fresh Admin login. Repeat for Company B. Include prior `undefined` toast and bad credentials regression.
3. Company activation/inactivation; Admin creation, role changes, deactivation/reactivation; employee capacity and enforcement.
4. Dashboard metrics and tables for every role with no data, small data, paginated large data, null fields, errors and permissions. Compare every displayed value to authorized API/database queries.
5. All sidebar routes, active state, hovering, keyboard focus, refresh and back/forward, links and quick actions.
6. Leads: manual create, update, validation, duplicate handling, status changes, sorting, filtering, pagination, assignment and two-employee editing conflicts.
7. Kanban: all six statuses, drag-and-drop, persistence, count alignment, activity history, mobile/small desktop window behavior, concurrent moves and rollback on API failure.
8. Comments/activity: real author, timestamp, add/view, chronology, XSS safety, tenant boundaries, SignalR refresh.
9. WhatsApp: official incoming message and webhook when credentials available, otherwise mocked payloads recorded separately as simulated, not live-passed; idempotency, tenant mapping, missing profile, unsupported type, retries, message history.
10. SignalR: two simultaneous authenticated desktop clients; live updates, offline/reconnect, expiry, revoked membership and correct company events.
11. Excel: all/filtered/selected records, authorization, formula injection, Windows save and open, 0 records and large datasets.
12. Company Settings and WhatsApp Settings: real loaded/saved data, no placeholders masquerading as completed features.
13. New announcement matrix and notification center, including read state after restart and tenant/role security.
14. New user-cap rules and concurrent membership actions with real PostgreSQL.
15. Electron build, packaged installer, startup, app upgrade compatibility, native save dialog and notifications if supported.
16. Performance, accessibility, error/empty/loading states, high-DPI, window resize, recoverability and usability walkthrough as real users.

For every test capture: test ID, requirement ID, role, company, preconditions, exact GUI/API actions, expected vs observed, screenshots/video, network response and database verification, result PASS/FAIL/BLOCKED/NOT RUN, linked bug ID, fix commit, rerun result. Automated tests supplement but never replace actual GUI checks.

## I. TEST -> FIX -> GUI RETEST -> REGRESSION LOOP

For each finding:

1. Reproduce on a controlled test environment.
2. Identify and document root cause, with source code/file references.
3. Add a regression test that fails on the original bug when practicable.
4. Apply the smallest safe fix without hiding failures.
5. Rebuild and restart running apps if necessary.
6. Repeat the original human-facing GUI steps.
7. Verify database, API and SignalR side effects.
8. Test neighboring features and cross-tenant access.
9. Run applicable automated suites and full regression for release-blocking changes.
10. Update the issue register and evidence links.

Prioritize P0/P1 defects before optional UI polish or feature expansion. Never convert BLOCKED/NOT RUN to PASS. Stop and ask approval before destructive migrations or production changes.

## J. RELEASE GATE / DEFINITION OF DONE

Release cannot be marked READY unless:

- Every approved V1 requirement is implemented, mapped to code, and tested (or explicitly removed from scope by owner).
- Every P0/P1 defect is fixed and independently retested.
- No known cross-tenant read/write/export/notification leak or auth bypass.
- Every dashboard widget uses verified data, or displays a truthful empty/error/unavailable state.
- Sidebar active states and all promised routes/actions work.
- Notifications target the correct active companies and audience, persist, show correct unread/read states, and never expose another user's information.
- Admin and Employee account caps cannot be bypassed, including concurrent requests.
- Required migration/backup/restore checks succeed in disposable/staging environments.
- Native Windows `.exe` functionality is verified on Windows; browser testing alone does not pass Electron-specific checks.
- Actual GUI workflows, API checks and automated tests have retained evidence.
- Any blocked external WhatsApp / deployment / code-signing testing is reported as BLOCKED and cannot silently be called verified production-ready.
- Product Owner receives a concise risk register and a scoped production readiness recommendation.

No automated process can prove there are zero defects; describe residual risks transparently.

## K. REQUIRED DELIVERABLES

Create/update under `docs/quality/`:

- `REQUIREMENTS_TRACEABILITY.md` — requirement -> code -> GUI -> API/database -> test/evidence -> status.
- `BASELINE_SCREENSHOT_FINDINGS.md` — screenshot discrepancy hypotheses and confirmed causes.
- `ARCHITECTURE_AND_DB_REVIEW.md` — schema diagram, tenant boundaries, keys, indexes, migrations and security recommendations.
- `SECURITY_THREAT_MODEL.md` — trust boundaries, threats, mitigations, risk acceptance.
- `QA_TEST_MATRIX.md` — runnable test cases with IDs.
- `DEFECT_REGISTER.md` — severities, reproduction, fix and regression status.
- `NOTIFICATIONS_DESIGN.md` — schema, authorization matrix, delivery, UI, API.
- `COMPANY_USER_LIMITS_DESIGN.md` — counting and concurrency rules, schema, UI and API.
- `UI_PARITY_AND_NAV_AUDIT.md` — current vs approved references and sidebar state tests.
- `RELEASE_READINESS.md` — measurable PASS/FAIL/BLOCKED/NOT RUN results with links to evidence.

Maintain evidence under an appropriate `artifacts/qa/` test-output directory, excluding secrets and customer personal data from Git.

## L. IMMEDIATE START COMMAND — AUDIT FIRST

Read the current V5 master specification, relevant V12 UI references, and this V13 document. Inspect the existing repository and actual running application. Give me:

1. A short architectural map and an inventory of real implemented vs incomplete modules.
2. A verified screenshot/data-integrity discrepancy list (especially 7 vs none, 7 vs 248, 4 vs 394, static trends, stale/demo widgets and incorrect sidebar selection).
3. A list of security-critical and data-integrity risks ranked P0/P1/P2/P3.
4. A detailed database design proposal for announcements, notifications and company user caps, including migrations and concurrency.
5. A UI/API plan for the two approved features.
6. A plan for full professional code review and real Electron/browser GUI testing.
7. A staged work plan: (1) P0/P1 data/auth fixes, (2) new feature migrations/implementation, (3) UI polish, (4) complete regression/release verification.
8. Exact test data, permissions, environment and external Meta credentials needed; identify blocked steps honestly.

**Do not change schema or implement new features during the first audit response. Wait for my approval of the plan.** Once approved, perform the work in small reversible steps and supply actual evidence after each stage.
