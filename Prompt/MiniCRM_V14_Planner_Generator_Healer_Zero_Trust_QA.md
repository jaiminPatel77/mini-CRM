# MINI CRM — V14 PLANNER → GENERATOR → HEALER
## Full Repository Review, Unsaved Changes Recovery, Real GUI Testing, Security Audit and Restart-From-Test-1 Regression

> **Purpose:** Improve and verify the EXISTING Mini CRM project. Do not create a new project, do not replace existing working modules, and do not declare success without evidence.
>
> **Product:** Angular + Electron Windows desktop CRM; ASP.NET Core API; PostgreSQL/EF Core; SignalR; multi-company Platform Owner / Admin / Employee roles; WhatsApp webhooks; leads; Kanban; activity; internal comments; Excel; platform announcements; company user limits.
>
> **Priority order:** Preserve work and data → identify the actual state → fix critical correctness/security defects → finish approved requirements → improve UI/UX and code quality → real end-to-end regression → evidence-based release decision.

---

## 0. EXECUTION CONTRACT (MANDATORY)

1. This is a **real application inspection, repair and testing task**, not a theoretical code review or a command-line-only test.
2. Inspect the existing workspace and the actual running software. Review the V5 functional specification, approved dashboard/Kanban/timeline/comments screenshots, V12 UI parity brief and latest V13 company-announcements/user-limits plan. Resolve instruction conflicts by favoring implemented approved V1 requirements, data/security correctness and latest explicit user instructions. Record conflicts.
3. Work as three coordinated responsibilities: **PLANNER** (risk model, requirements, exhaustive test cases), **GENERATOR** (minimal well-reviewed changes and missing approved implementations), **HEALER** (reproduce, find root cause, fix, retest and restart suite).
4. **Do not claim all tests passed just because build, lint, `ng test`, `dotnet test`, or API health check passes.** These are supporting evidence only.
5. Use actual GUI input: clicks, typing, selection, dragging, keyboard, scroll, resize, focus, navigation, logout/login, app close/reopen. Test browser rendering AND packaged Windows Electron features where possible. Clearly mark unavailable Windows/GUI capabilities **BLOCKED**, never PASS.
6. Test only owned/authorized development or staging systems with disposable test tenants, accounts, data and approved credentials. Never attack third-party systems or production accounts, perform destructive flooding, exfiltrate records or reveal secrets. Security tests should use safe controlled inputs and rate limits.
7. Make no destructive database/schema changes, credential resets, real Meta API sends, paid-service actions, production deployments, Git force pushes or remote pushes without explicit authorization. Preserve work at every step.
8. Fix verified in-scope defects without requiring approval for every small change; request approval for risky migrations, broad refactors, changed business requirements, new out-of-scope features or production actions.
9. Reports must distinguish: **PASS (executed and evidenced), FAIL (executed and incorrect), BLOCKED (cannot execute), NOT RUN (not attempted), N/A (reason documented)**.
10. “Perfect”, “100% bug-free”, “unhackable” and “production-ready” are not acceptable conclusions without specific evidence and bounded criteria.

---

## 1. FIRST ACTION — UNSAVED FILES, WORKSPACE STATE, SAVE AND SYNC

**Before editing or launching tests:**

1. Inspect the active editor's dirty/unsaved buffers through available IDE capabilities. List each file and its unsaved state. If the agent cannot inspect unsaved buffers, explicitly ask the operator to use **Save All** in the editor before proceeding; never assume the disk version includes unsaved changes.
2. Read existing file contents and diffs before modifying. Inspect `git status --short`, tracked/untracked/ignored paths, staged/unstaged changes, recent commits and branch. Treat every existing modification as user work; do not discard, reset, checkout, overwrite or autoformat unrelated work.
3. Preserve a checkpoint: create a new **non-destructive** working branch if needed, and/or a patch/backup of tracked/untracked changed files in a safe location. Do not accidentally include secrets, `.env`, user data, DB dumps or build artifacts in commits.
4. Review editor diagnostics and obvious conflict markers, incomplete imports, half-written methods, unsaved formatting and generated-file collisions.
5. When reviewed, **save all buffers to disk** using the IDE/editor. Confirm no dirty indicators remain. Inspect `git diff` again and compare important files against the intended change.
6. Determine what **sync** means in this workspace: local file synchronization, Git staging/commit, or Git remote push. Do not confuse saving with committing, or committing with pushing. Build and test before any commit. Create a descriptive local commit only if authorized by the existing workflow. **Ask explicit permission before Git push or cloud/remote sync**, naming destination branch. No `--force`.
7. Check working-tree status again after each major stage; ensure edits are actually saved and not only visible in memory. Never report `SAVED`, `COMMITTED` or `PUSHED` unless verified.
8. Produce `docs/quality/V14_WORKSPACE_BASELINE.md` recording dirty files, recovery actions, branch/commit identifier, local configuration, unavailable tools and known risks. Avoid including credentials.

**Gate A:** No unreviewed unsaved changes, no accidental user-change loss, safe checkpoint recorded.

---

## 2. PLANNER — UNDERSTAND THE WHOLE SYSTEM BEFORE FIXING IT

### 2.1 Inventory

- Inspect every relevant Angular feature route, template, service, signal/store, guards, interceptors, sidebar/header and component styling; include pages below the fold and all role-specific variants.
- Inspect Electron main/preload/IPC, packaging, navigation controls, update behavior, credential handling, file save/dialog APIs, notification behavior and application lifecycle.
- Inspect ASP.NET Core API endpoints, DTO mapping, validation, authorization policies, Identity/JWT/refresh flows, SignalR hubs, worker services, queue/inbox, dependency injection and logging.
- Inspect EF Core entities, migrations, filters, indexes, foreign keys, transaction boundaries, seeding, backup/restore, PostgreSQL roles and tenant-scoping rules.
- Locate real API calls, cached or computed metrics, mocks, placeholder pages, sample text, hardcoded trends, invented integration health, fallback values and unused UI buttons.
- Review every approved functional requirement vs implementation vs corresponding GUI location; list missing features rather than silently excluding them from testing.
- Include Platform Owner announcements (Admins/Employees/Both, all/selected companies, priority/read state) and per-company Admin/Employee limits, including backend enforcement and concurrent creation, if approved/implemented.

### 2.2 Risk and threat analysis (authorized, controlled)

Think about how normal users, a careless operator and an attacker might cause failures **within a safe local/staging test**:

- Malformed inputs, missing names/phones, Unicode, long strings, wrong date/time, zero/empty/paginated values, rapid clicks, duplicate submissions.
- Unauthorized direct API access, ID enumeration, tenant or role parameter tampering, stale JWT, disabled user, missing membership, expired/rotated refresh tokens.
- XSS-like strings handled as plain text, HTML injection, Excel-formula injection, unsafe filenames, unrestricted Electron IPC, navigation and untrusted URLs.
- Cross-tenant references and exports, webhook spoof/invalid signatures, duplicate/out-of-order events, unknown WhatsApp account ID.
- Conflicting Kanban moves, simultaneous user creation against seat limits, partial transactions and network interruption.
- Oversized response/performance pressure within safe test limits, memory leaks, slow DB, missing indexes, connection loss/reconnect, backend restart.
- Data integrity failures, last-admin deletion/deactivation, partial company provisioning and contradictory KPI counts.

Create `docs/quality/V14_REQUIREMENTS_TRACEABILITY.md` and `docs/quality/V14_TEST_MATRIX.md` with **stable case IDs** (T001, T002, etc.), role, preconditions, exact GUI action, expected UI output, expected API/DB state, negative cases, evidence path and actual status.

**Do not reduce scope to the two bugs previously reported. Seek unknown defects proactively.**

### 2.3 Prepare test infrastructure

- Confirm actual execution environment: local Windows Antigravity, built-in/connected Chrome, remote agent, or headless-only. Identify precisely which GUI/desktop operations are possible. Prefer supported local browser control for live Angular UI and Windows GUI automation for the packaged Electron installer.
- Use an **isolated test PostgreSQL DB** and distinct test accounts, with at least two companies, two Admins per company where permitted, multiple Employees, a Platform Owner, and realistic seeded leads/messages/activities/notifications. Snapshot/reset to a deterministic baseline between full-suite runs.
- Validate that the launched frontend points at that test backend/DB, not production. Confirm API URLs, migration state, active seed data, role claims, response schemas, time zone/locale and source code version.
- Test viewport sizes including 1920×1080, 1440×900, 1366×768, and smaller desktop windows; account for Windows DPI scaling and browser zoom. Use 100% zoom and identical viewport/DPR for source-vs-live comparisons.
- Label all synthetic data in TEST ENVIRONMENT only. Never show fabricated CRM data in production. Never expose credentials in screenshots/logs.

**Gate B:** Requirement map, real test environment and full test plan ready.

---

## 3. REAL GUI TESTING — EVERY ROLE, MODULE, PAGE AND CONTROL

For every feature: **launch → navigate → act → observe → compare API/DB → reload → sign out/in → retest permission boundaries**.

### T-series coverage inventory (expand every line into concrete cases)

1. **Application lifecycle:** first launch, installer, startup, resize/maximize/minimize, app icon, titlebar, multiple launches, tray (if implemented), close/restart, reconnect, auth persistence, update handling, error recovery.
2. **Authentication:** valid/invalid login, unknown user, wrong password, lockout/rate limiting, email casing, whitespace, logout, session expiry, refresh rotation, revoked token, disabled company/user, password change/reset, new company admin provisioning then login, repeat login after restart.
3. **Platform Owner:** companies list, create/provision, duplicate company code/email, edit/activate/deactivate, initial Admin provisioning, count correctness, capacity configuration, audit visibility, safe platform-wide metrics without private tenant data leaks.
4. **Company Admin:** employee creation, activation/deactivation, password reset, role changes, last-active-Admin guard, company settings, WhatsApp settings and integration state, limits and capacity indicator, employee visibility.
5. **Employee:** navigation, accessible own-company records, allowed edits, restricted admin menus and APIs, assigned lead handling, denied privileged actions.
6. **Sidebar/navigation:** precisely one active item per route (except justified parent hierarchy), keyboard focus, back/forward navigation, deep linking, refresh, collapsed state if implemented, correct icons/titles, no links to placeholder routes, no duplicate active state from route aliases.
7. **Dashboards:** all KPI counts match DB and API; all cards, charts, filters, summary periods, trends, messages and activity use real values; differentiate loading/zero/empty/error/unauthorized/unavailable; no hardcoded 7/248/394 or fabricated percentages; no contradictory company counts.
8. **Leads:** create/edit, normalized phone, manual lead without phone where allowed, duplicates, pagination, sorting, searching, filters, status changes, assignments, concurrency, invalid status, very long names, Unicode, reload persistence.
9. **Kanban:** six stages, accurate per-column counts, drag/drop, cancel/revert on API error, keyboard accessibility where applicable, concurrent moves, activity entry, list↔board consistency, real-time updates.
10. **Message history/WhatsApp:** inbound text/media placeholders, chronology, timestamps, missing profile, duplicate message ID, unknown phone number ID, valid/invalid signature, retry/reordering, inbox recovery, account-to-company mapping and coexistence conditions. Separate simulated payload testing from real Meta end-to-end verification; mark real integration BLOCKED if credentials not configured.
11. **Activity History:** event source, actor, old/new values, sorting, timezone, visibility, immutable/auditable records; never invent fake calls/meetings.
12. **Comments/Notes:** post/read/reload, empty/long/malicious-like text, author identity, tenant isolation, no accidental WhatsApp send, deleted/disabled author handling, notifications if approved.
13. **Notifications (new):** Platform Owner compose and target Admin/Employee/Both, selected/all companies; recipient count, publish, duplicate click, per-recipient persistence, unread counter, mark read, reopen persistence, role/tenant boundaries, SignalR reconnection, authorized user only, expiry where implemented.
14. **Company seat limits (new):** unique limit configuration, first Admin provisioning, create/reactivate/change role, last Admin, simultaneous requests at capacity, lowering below existing users, account deactivation and re-enablement, clear errors, audit trail.
15. **Excel exports:** all/filtered/selected, correct company, correct fields, no excluded records, special characters/formula injection, empty set, large export, correct file saved through Electron and valid `.xlsx` readable in spreadsheet software.
16. **Realtime:** two employee sessions and one Admin session; new lead/status/comment/notification updates; reconnection, permission revocation, missed-event refresh; ensure inactive sessions don't receive private data.
17. **Company Settings and WhatsApp Settings:** real forms where approved, pre-population, validation, save, reload, authorization, configuration status; no unfinished “Phase N will implement” placeholders presented as working.
18. **Accessibility/UX:** readable labels, controls, focus order, contrast, keyboard usage, tooltip/help, confirmation for destructive actions, readable errors, click targets, responsive desktop layout, scrollbar behavior, high-density and zoom.
19. **Deployment/security:** configuration separation, secrets not committed, Electron hardening, HTTPS, backend validation, EF filters plus mutation enforcement, composite tenant-safe FKs, rate limiting, CORS, production errors, database backup/restore in disposable environment.
20. **Negative/worst cases:** internet loss mid-save, backend 500/401/403/409/429, DB unavailable, stale UI state, simultaneous submissions, corrupt/partial response, stale pagination, zero dataset, tens of thousands of records within safe staging limits, permission revoked during an open session.

Every visible button, menu item, card action, modal, hover-driven control, link, filter, pagination control, form validation state, keyboard shortcut and sidebar route MUST map to a recorded test case. Test page content above and below fold.

**If a required feature is missing, classify as MISSING IMPLEMENTATION and propose/implement the approved V1 feature—never simply remove it from the test list.** New unapproved features require approval.

---

## 4. PIXEL-BY-PIXEL UI PARITY + DATA-ACCURACY AUDIT

Use the approved Employee, Company Admin and Platform Owner dashboard images and Kanban/Timeline/Comments references as visual targets.

1. Capture a **real screenshot** of every route, role and major interaction state at controlled viewport, zoom, DPR, font loading and test dataset.
2. Compare source and actual render for: navigation width, header height, content margins, alignment, card size, panel placement, spacing, typographic hierarchy, text wrapping, clipping/overflow, grid columns, table headers, buttons, icon consistency, shadows, border radius, colors, status badges and empty/error states.
3. Use visual-diff tooling when available, with documented thresholds, but also inspect semantics and responsive design. The reference is an image mockup, so literal pixel identity is not always achievable due to different fonts, dynamic real data, DPI and platform rendering. Aim for faithful layout and intentional deviations only.
4. Detect horizontal/vertical overflow, sticky headers, z-index issues, overlapping menus, hidden cards, wrong tab/sidebar highlights, focus states, cut-off labels, insufficient contrast and inaccessible hover-only interactions.
5. Do not manufacture records to imitate the screenshot. If the dataset is smaller, preserve the design and display an honest empty or reduced state. **Do not show values or charts without valid data.** Only use zero when a query succeeded and the true count is zero.
6. Any UI error caused by response DTO mismatches, misbound fields or stale state must be fixed at the appropriate boundary, not covered with a cosmetic placeholder.
7. Save **before/after screenshots** with exact viewport and test-account context; report any remaining differences individually.

---

## 5. PROFESSIONAL CODE REVIEW AND DB SECURITY REVIEW

Review and improve (without needless rewrite):

- **Angular:** strict types, API contract models, reactive state/signals, subscriptions and cleanup, change detection, input validation, error/loading handling, route guards, template XSS safety, accessibility, duplicate components, stale caches and testability.
- **Electron:** context isolation, sandbox, restricted preload IPC, no Node integration in renderer, CSP, external URL controls, secure credential storage and lifecycle, single-instance behavior, native save/dialog validation, update signature/distribution plan.
- **ASP.NET:** DTO/service boundaries, clean dependencies, authorization at endpoint AND resource levels, correct status codes, idempotency, structured errors, exception handling, log redaction, async cancellation, transactions, concurrency and input normalization.
- **PostgreSQL/EF Core:** migrations and schema drift, indexes and query plans, company-scoped unique constraints, ownership-safe foreign keys, global filters and filter bypass, RLS feasibility, safe raw SQL, database least privilege, backup/restore and retention. Confirm tenant context is isolated per request/worker.
- **Notifications:** minimal content, per-recipient snapshots, audience targeting, read state, idempotent publish, company targeting and account disablement behavior.
- **Seat limits:** serialization and transaction boundaries, atomic counting/insertion/reactivation, role moves, last active Admin protection, concurrent requests, audit logs.
- **WhatsApp:** HMAC on raw body with constant-time comparison, app-scoped secret, durable inbox before acknowledgment, retries, unknown account handling, no secrets in logs, no false claims about existing-app coexistence.
- **Security review:** use recognized authorization, authentication and injection test categories (OWASP ASVS/API guidance) strictly in an authorized local/staging environment. Test attempted unauthorized direct API calls and data tampering using *safe* fixtures. Never perform harmful traffic or uncontrolled exploitation.
- **Maintainability:** remove dead code, misleading comments, repeated magic values, unnecessary abstractions, untested fake fallbacks, brittle hacks. Improve logging, naming, API contracts, migration reliability, dependency compatibility and documentation.

For each proposed change document: defect/risk, code evidence, root cause, intended fix, alternatives, scope, migration impact, affected tests, and outcome. Require review before broad refactors.

---

## 6. GENERATOR → HEALER LOOP: RESTART ENTIRE SUITE AFTER EACH FIX

**Mandatory behavior requested by project owner:**

Assume there are tests `T001 ... TNNN`. Execute them in deterministic order.

If `T003` fails:

1. Stop the current pass and record failure with screenshot, logs, repro steps, expected/actual results and severity.
2. Investigate root cause (frontend, API, DB, permissions, synchronization, configuration). Do not guess.
3. Apply the smallest reliable in-scope fix. Review its diff. Save all changes.
4. Execute focused tests for the changed behavior and any critical new tests protecting against recurrence.
5. Restore the isolated test fixture/snapshot as needed so a full run is comparable.
6. **Restart at T001**, NOT T004. Reopen/reset the app and rerun T001 → T002 → T003 → ...
7. If a new test fails, repeat the cycle and again restart at T001.
8. Continue until a complete full pass finishes with no FAIL for all executable release-critical cases; or until a documented blocker, safety issue, environment limitation or approval requirement prevents continuation.
9. Never hide, skip, delete, weaken or alter a failing test merely to obtain green status. Add tests for previously missing/undiscovered bugs.
10. Track **pass number, source revision, fixture version, time, test outcomes, failure, fix and regression evidence**. Avoid infinite loops: if repeated attempts do not converge, escalate with a precise blocker instead of claiming success.

Supporting automated tests (`dotnet test`, Angular unit tests, Playwright/Electron tests, static analysis and dependency audits) are required **in addition** to real GUI testing, never in place of it.

---

## 7. HONEST RELEASE GATES

Do **not** label the CRM production-ready unless:

- No unresolved Critical/High defects or known tenant/authorization bypasses.
- All approved required features exist and are testable, or are explicitly documented as blocked/not available and release scope has been approved accordingly.
- Full GUI regression has actually been completed from T001 to TNNN at the final source revision, with evidence.
- Company A/B isolation is verified at UI, API, DB, export, webhook and SignalR levels.
- Provision new company → create first Admin → logout → login as Admin → create employee → reopen app → verify account and data persistence works.
- Dashboard numbers and charts reconcile against authenticated API and test DB; no production fake statistics or statuses.
- Role-based notifications and account limits satisfy concurrency and negative tests.
- Windows `.exe` native functionality is tested on Windows, or explicitly remains BLOCKED and prevents claiming full desktop readiness.
- Real Meta integration is marked BLOCKED until actually tested with approved credentials and number; mocks are not a substitute for claiming live WhatsApp integration success.
- Code, schema and secrets security checks are reviewed and any major findings resolved.
- Required test evidence, residual risks and known limitations are disclosed.

---

## 8. REQUIRED OUTPUT DOCUMENTS

Create/update these within `docs/quality/`:

- `V14_WORKSPACE_BASELINE.md` — unsaved files, saved changes, Git state/checkpoint; no credentials.
- `V14_REQUIREMENTS_TRACEABILITY.md` — V5/V12/V13 requirement → implementation → GUI/API/DB evidence → status.
- `V14_TEST_MATRIX.md` — every test ID, step-by-step actions, expected vs actual, role/tenant, evidence path, status.
- `V14_BUG_REGISTER.md` — severity, repro, root cause, code changes, retest, regression revision.
- `V14_CODE_REVIEW.md` — architectural and security findings with specific files/lines.
- `V14_UI_VISUAL_DIFF.md` — route-by-route reference comparison, screenshots, viewport, differences.
- `V14_SECURITY_AND_TENANCY.md` — authorized abuse/negative testing and mitigations.
- `V14_REGRESSION_RUNS.md` — each full-suite pass and restart after fixes.
- `V14_RELEASE_READINESS.md` — PASS/FAIL/BLOCKED/NOT RUN summary and honest conclusion.

**Every PASS must link to evidence** (screenshot/video/trace/log/test output or verifiable DB query results with secrets redacted). Avoid screenshots containing customer data.

## 9. FIRST RESPONSE AND START INSTRUCTIONS

Start by inspecting the workspace and unsaved buffers. Tell me what you can actually access (IDE, Git, local Chrome, Electron GUI, test PostgreSQL), what is unsaved, which branch/version is under test, and which actions need approval.

Then build a realistic requirement traceability map and initial test matrix, run the actual GUI if available, and begin the loop. Do not ask me to perform tests you can perform in the authorized local environment. Do not wait for approval between routine safe bug fixes; request approval for destructive migrations, remote sync/push, deployment, credential changes and scope expansion.

**Do not report “ALL TESTS PASS” or “READY FOR PRODUCTION” until the gates in section 7 are actually demonstrated.**

**Final delivery format:**
- Workspace saved? Evidence.
- Git state and sync/commit status? Evidence; distinguish not pushed.
- Number of test cases discovered, executed, passed, failed, blocked, not run.
- Number of full-suite restarts and the final source revision tested.
- Critical missing features and root-cause bug fixes.
- UX parity findings across all roles/pages.
- Security/database findings and remaining risks.
- Release status: READY / NOT READY / BLOCKED, with justification.
