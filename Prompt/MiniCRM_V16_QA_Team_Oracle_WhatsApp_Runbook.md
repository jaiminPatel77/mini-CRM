# Mini CRM — V16 QA Team, Oracle Staging, WhatsApp Cloud API Runbook

**Purpose:** Verify an existing multi-tenant Windows desktop CRM end-to-end before staging deployment, deploy the existing ASP.NET Core + PostgreSQL system on Oracle Cloud, and integrate WhatsApp Business via its official API. **Do not scaffold or replace the existing application.**

**Source of truth:** Existing Mini CRM requirements (V5), approved role dashboard references (V12), approved announcements and company account limits (V13), and current implemented source code. Source code is evidence of what exists, not a replacement for requirements.

**Current state:** Release readiness is **UNVERIFIED**. Previous “all pass” claims do not establish actual test coverage. Do not connect real customers or production WhatsApp until all critical gates are satisfied.

## A. Agent operating instructions

You are a coordinated team of specialists, led by a QA/Test Manager, working on the **existing repository**:

1. **QA manager:** Inspect requirements, build a traceability matrix, define test IDs, evidence requirements and release gates.
2. **Functional/UI tester:** Open the real Angular UI and packaged Windows Electron app. Use all controls as real Platform Owner, Company Admin and Employee users. Check design references, accessibility and keyboard/mouse interactions.
3. **API/integration tester:** Verify authenticated REST requests, Meta webhook validation, idempotent processing, durable inbox, SignalR events and failure recovery.
4. **Database engineer:** Inspect actual EF Core entities, migrations, PostgreSQL schema, indexes, tenant-scoped foreign keys, backups and rollback paths.
5. **Security tester:** Conduct *authorized, non-destructive* authentication, authorization and tenant-isolation testing only on disposable test systems; use OWASP ASVS/API Top 10 as checklists. Never access a real third party's records.
6. **Windows/Electron release tester:** Verify Windows installer, startup, session persistence, credential storage, native save dialog, IPC bridge, update strategy, clean uninstall.
7. **Performance/reliability tester:** Test concurrent employee edits, account limit races, queue retries, reconnection, app/server restart, database resource limits and modest representative load.
8. **Senior architect/code reviewer:** Verify maintainability, DI/layer boundaries, logging redaction, null/state handling, error contracts, resource cleanup, tests and refactoring risk.

If multiple agents are available, delegate with a shared test ledger; otherwise execute these responsibilities sequentially. No role may self-attest another role's unexecuted tests.

### Mandatory constraints
- Inspect and preserve unsaved buffers and Git changes before beginning. Save All only after inspecting diffs. Never discard user edits. Create a labeled checkpoint/branch or commit only if authorized. **Do not push to a remote without explicit approval.**
- No production database mutations, migrations, deployments, paid purchases, token disclosures, or real-user messaging without approval.
- Use disposable Company A/B tenants, synthetic leads, test employee accounts and a separate test PostgreSQL database.
- A successful `dotnet test`, `ng test`, lint or compile is **supporting evidence**, never a substitute for GUI tests.
- A browser UI does not verify Electron's native behavior; both browser and real Windows `.exe` require independent verification. If GUI/Windows access is missing, mark test **BLOCKED** and do not claim PASS.
- Every PASS includes: test ID, exact app/version/Git commit, role/company, input/test fixture, GUI actions, observed screen, backend/data assertions, and evidence path (screenshot/video/log). FAIL/BLOCKED/NOT RUN must remain separate.
- Any auto-generated proof must capture actual runs, not recreate expected screenshots.
- Fix documented defects in scope; request approval before destructive schema changes, access policy changes, broad rewrites or production actions.
- Do not claim the app is “perfect”, “unhackable” or “production ready” without complete evidence.

## B. PLANNER: inventory before fixing

1. Determine actual Angular/Electron/.NET/EF Core/Npgsql versions, scripts, build targets, environment configuration, deployment files and migration history. Verify any needed package/support versions using official docs.
2. Inventory **every** route, sidebar entry, tab, modal, dropdown, date-picker, form, icon button, keyboard action, hover, tooltip and feature flag.
3. Build requirements traceability mapping each V1 requirement to UI routes, controller/endpoint, service/use case, DB table, test ID and status: implemented, incomplete, placeholder, missing, not testable.
4. Search for hardcoded business counts, mock/sample records, demo labels, TODOs, empty onClick handlers, misleading online/sync statuses, swallowed API errors and `??` fallbacks that hide errors.
5. Reconcile the three role dashboards against exact approved images, using identical 16:9 viewport and realistic window sizes; also inspect **all other pages**, not just dashboards.
6. Audit tenant data model: per-company ownership, isolation of children, company memberships, lead assignment, auth claims vs live membership status, SignalR group joins, exports, comments, announcements, WhatsApp account routing, user caps.
7. Plan the complete deterministic test suite and data reset strategy. Note which external Meta tests require an approved test account; mock webhooks alone do not prove live Meta delivery.
8. Produce risk register with severity P0/P1/P2/P3 and dependency list; fix highest-risk defects first.

## C. GENERATOR: test matrix (minimum coverage, expand by code inventory)

### C1. Platform owner
- First login, expired sessions, logout, restart, wrong password, disabled account, token revocation.
- Create Company A and Company B; required/invalid/duplicate names/codes; concurrent creation; success message correct; database persistence.
- Provision first Admin; log out; log in as that new Admin; restart; repeat. Validate no `undefined` values or inconsistent tenant claims.
- Edit/activate/deactivate companies; disabled company cannot use API or SignalR; audit event captured.
- Company list, pagination, filters, proper counts; every KPI matches authorized SQL queries. No synthetic growth graph, trends, accounts, integration statuses or issues.
- Company Admin/Employee seat limits: creation, reactivation, role change, 2 simultaneous creations, final Admin safety, decreasing cap below usage; server rejects bypass attempts. Count active memberships per policy.
- Announcements to admins, employees, both; all or selected tenants; invalid targeting; read/unread state, duplicates, 2 clients, restart, disabled users, expired announcements, role changes, audience isolation.
- Audit logs expose only approved administrative metadata, no plaintext tokens/WhatsApp secrets/customer message dumps.

### C2. Company Admin / Employee
- Log in separately as Company A Admin, Company A Employee, Company B Admin and Company B Employee; check every navigation item and role visibility.
- Employees cannot call admin-only APIs directly even if UI hides controls. Company A cannot read/edit/export Company B IDs by changing URL, body or query string.
- Create employees; account caps enforced; deactivate/reactivate and log in again. Prevent deactivation of final active Admin.
- Company Settings: view, edit, save, refresh, validate, error states; no placeholder-only page.
- WhatsApp Settings: correct account mapping, connection state from backend, credential handling and meaningful empty/error states.
- Sign out and change company/user, verify UI and caches never show previous tenant's data.

### C3. Leads, Kanban, assignment, comments, timeline
- Add new/manual lead; edit; duplicate phone normalization; empty/very long names; Unicode/Gujarati/Hindi; phone with and without country code; special characters; whitespace/trim.
- Search by name/phone; filter/sort; date boundaries/UTC-local conversion; pagination empty/last page; selected/all/filtered export.
- Status dropdown shows actual persisted selection; selected option highlighted; outside click closes; Escape/Enter/arrows; scrolling, overlay clipping, focus management, rapid changes and API failure rollback.
- Change New -> Interested, close drawer, reload, restart, open list, Kanban, dashboard, timeline; all must agree.
- Assigned To uses company-authorized active employees; search, assign/reassign/unassign; race/conflict and deactivated assignee; assignment activities and live sync.
- Kanban drag/drop within/across columns, keyboard accessible alternative, invalid state, concurrency conflict, error rollback, all six statuses, pagination/board load.
- Internal comments: create, persist, read, author, timestamp, permissions, HTML-like text rendered safely, duplicate click, rapid save, unauthorized cross-company access.
- Activity history: actor, before/after values, order, deterministic timestamps, duplicate events, proper tenant isolation.
- WhatsApp message history: chronological, malformed payload, media placeholders, missing profile, duplicates, webhook replay, out-of-order data and stable lead status.
- Excel formulas beginning `=`, `+`, `-`, `@` do not execute; export only tenant-authorized selected leads.

### C4. Visual and interaction audit — **every route**
- Sidebar: only one active item; nested paths; browser back/forward; keyboard navigation; focus and hover states; each link goes to actual correct route.
- All dropdowns: selected item, style, alignment, off-screen positioning, outside-click dismiss, Escape dismiss, keyboard interactions, no accidental dismiss while selecting.
- All buttons/inputs: loading, disabled, validation, error/success states, double-submit, refresh and retry.
- Compare typography, spacing, icons, colors, shadows, border radii, card sizes, grid proportions and alignment at **1920x1080, 1440x900, 1366x768**, plus narrow/zoomed window and 125%/150% Windows display scaling.
- Horizontal overflow, clipping, scroll containers, modal focus trap, screen-reader labels, contrast and visible focus.
- Do not copy fictional values from reference mockups. When backend data is empty show honest empty states; on API error show error; unsupported comparisons show `—`/N/A, never invented percentages.

### C5. Reliability and adversarial security testing (isolated authorized system ONLY)
- Bad/missing/expired/forged tokens, replayed refresh token, logout/revocation, disabled user session, tenant switch while requests are in flight.
- Unauthorized resource IDs, cross-tenant record links and child IDs; POST/PUT/PATCH/DELETE/exports; SignalR group joins; no IDOR/BOLA.
- Repeated/double form submissions, malformed/oversized JSON, script-like content, encoding and Unicode, parameter tampering and rate limits.
- Validate input and output encoding; do not deliberately use damaging payloads against public systems.
- Two users editing same record concurrently; stale-version update produces explicit conflict rather than silent overwrite.
- Two simultaneous user creations at capacity boundary; no role-limit race.
- Webhook verification challenge, invalid signature rejected, valid signature accepted, duplicate event idempotency, unknown PhoneNumberId rejected/quarantined, persistent inbox, backoff and worker restart.
- DB unavailable; API timeout; reverse proxy/WSS interruptions; app offline/reconnect; disk nearly full in disposable VM; CPU/memory under measured test load; graceful failure.
- No tokens in logs, renderer assets, screenshots or exports. Validate CSP, Electron nodeIntegration off, contextIsolation on, validated IPC and safe navigation.
- Backup created/restored on separate temporary database; PostgreSQL never public-facing.

### C6. Windows release verification
- Build app with release API endpoint (stable domain), not localhost.
- Install on clean Windows PC, first launch, login, native Excel save, notifications, tray if enabled, reboot and relaunch, clean uninstall.
- Code-signing and update-feed behavior tested separately if included; report unsigned build or updater not tested as limitations.
- Multiple PCs and roles simultaneously: create lead on PC1; PC2 receives live update; reconnect PC3 and refetch; role changes revoke authorization promptly.

## D. HEALER: strict defect cycle

1. Record reproducible failure and attach genuine screenshot/video, response, logs and DB evidence.
2. Isolate cause in actual source. Identify incorrect contract, bad migration, race, error handling or UI logic; never patch symptoms with fake values.
3. Make smallest safe fix with appropriate code review and additional automated regression test.
4. Build and launch; reproduce the same GUI workflow and confirm DB/API behavior.
5. **Restart full regression test execution at TEST-001** on a known clean fixture, as requested. Keep previous failing run and evidence in reports. Do not delete history or silently redefine tests.
6. Repeat until a single complete final regression run on the exact release commit has no failing required tests, or report clear blockers.
7. Escalate important design/product choices or schema changes for approval. Time/resource limits must be reported, not hidden.

## E. QA exit gates

- No unresolved P0/P1 security, authentication, data-loss, tenant isolation, webhook integrity or core business workflow defects.
- Required functionality actually implemented and verified through GUI+API+DB, not placeholder pages.
- Company A/B isolation passes all role and resource tests.
- All dashboards and user-visible counts derive from real data; no fabricated business metrics.
- Clean complete final regression run with evidence on the exact release commit and supported Windows build.
- Real Meta test-number callback/lead capture validated before claiming WhatsApp integration production-ready.
- Off-VM backup and restoration drill passed before storing important customer data.
- Any blocked external integration or Windows requirement is explicitly marked BLOCKED, never PASS; release decision remains conditional.

## F. Oracle-first, Render-ready staging deployment (after QA approval)

### F1. Architecture

```text
Windows MiniCRM.exe (Angular + Electron) [multiple PCs]
             |
          HTTPS/WSS
             v
api.<your-owned-domain> (Cloudflare DNS/proxy, optional)
             |
       HTTPS -> Nginx reverse proxy (Oracle Ubuntu ARM64 VM)
             |
    ASP.NET Core API + SignalR + Durable Webhook Worker
             |
       PostgreSQL on private Docker network

Meta WhatsApp Cloud API -> HTTPS /api/webhooks/whatsapp -> API
```

Do **not** deploy a separate public Angular/Cloudflare Pages website for a Windows-only CRM. Cloudflare Pages is optional for a future browser-based portal. Keep a stable API hostname so later migrating the backend to Render usually needs DNS/configuration changes, not a new desktop installer.

### F2. Oracle provisioning checklist

1. Create Oracle Cloud tenancy/account, select home region, verify Always Free quota and VM availability. Current official free tenancy A1 allowance is equivalent to **2 OCPUs + 12 GB RAM**, with limits/availability subject to Oracle's console.
2. Create Always Free-eligible Ubuntu Ampere A1 instance (ARM64). Choose SSH key-based authentication; avoid passwords. Attach appropriate boot volume within quota.
3. Use an OCI VCN/security list or NSG to allow inbound **TCP 443**, optionally **TCP 80** for HTTP redirect/challenge, and restrict **TCP 22** to a trusted administrator IP or use OCI Bastion. Do not publicly expose ports 5432, 5000, 5001 or Docker services.
4. Update Ubuntu, install Docker Engine + Compose plugin using the official Docker Ubuntu instructions; verify ARM64 images and dependencies support `linux/arm64`.
5. Build backend image for Linux ARM64; ensure all native libraries are ARM-compatible. Keep DB and API on private Docker network; mount named DB volume. Configure health checks, restart and bounded logs.
6. Create a dedicated staging database and test users; configure secrets via protected env/secret provider; enforce file permissions. Never commit production `.env`.
7. Apply **reviewed** EF Core migrations via controlled one-shot deployment task, with backup and rollback plan; do not auto-run unpredictable migrations in each app instance startup.
8. Configure Nginx reverse proxy and trusted TLS origin certificate. For SignalR/WSS, configure HTTP/1.1, Upgrade and Connection headers, forwarded scheme/host and suitable timeouts.
9. Add `api.<your-owned-domain>` DNS record (Cloudflare optional). If proxied, enable WebSockets; use **Full (strict)** SSL with valid origin certificate; avoid Flexible SSL.
10. Confirm `GET /health` (or repository's actual health path), JWT login, API calls, SignalR, rate limit/error handling, PostgreSQL isolation and backup. Do not expose detailed health/diagnostics publicly.
11. Build release Electron installer pointing to the stable HTTPS API domain; verify CSP, custom protocol, permitted API origins, certificate validation and native IPC.
12. Install on 2–3 team Windows PCs for staging pilot; perform synchronized lead and account tests plus network recovery.

**Operational:** Configure automated encrypted logical DB backups stored **outside the VM**, retention, access controls, monitoring, and monthly restore checks. A single free VM is a single point of failure; no uptime SLA is assumed. Avoid production data until reliability is accepted.

### F3. Later Render migration

- Keep backend containerized and externalize all configuration.
- Preserve PostgreSQL schema/migration history, tenant data, encryption keys, auth signing materials, durable webhook inbox and account mappings.
- Quiesce writes, take a consistent final backup, restore to managed PostgreSQL, verify row counts and integrity, test the Render API, cut over the stable domain with controlled TTL and safe rollback.
- Do not let both backends process the same WhatsApp webhooks without a coordinated migration plan.

## G. Official WhatsApp Cloud API setup (test number first)

### G1. Prerequisites

- Meta developer account and Meta app configured for WhatsApp Business Platform.
- Test business / test phone number and approved test recipient(s) initially.
- `WABA_ID` (WhatsApp Business Account ID), `PHONE_NUMBER_ID`, an appropriate access token for the account, app secret and webhook verification token.
- Later for multiple customer companies: authorized onboarding/Embedded Signup or partner/tech-provider flow and correct permissions. Never assume every existing WhatsApp Business mobile-app number can use App Coexistence; validate eligibility and consequences before migrating.
- Use the appropriate `whatsapp_business_management` and `whatsapp_business_messaging` permissions for the actual Meta operations; more permissions/app review may be required for onboarding other companies.

### G2. Secure webhook setup

1. Locate the **actual** ASP.NET Core webhook route in the existing repository. If it is `/api/webhooks/whatsapp`, use: `https://api.<your-owned-domain>/api/webhooks/whatsapp`.
2. On Meta Developers App Dashboard > WhatsApp / Configuration (labels may vary by app type), enter **Callback URL** as that public HTTPS route and a random **Verify Token** chosen by you. This is **not** the access token and must match the backend's protected configuration.
3. The `GET` route validates `hub.mode`, `hub.verify_token` and returns raw `hub.challenge`; wrong verify token must be rejected.
4. Subscribe to WhatsApp `messages` webhook field and ensure the Meta app is subscribed to the correct WABA. The same field may include message/status events, so dispatch by payload event type.
5. `POST` route validates `X-Hub-Signature-256` using the raw HTTP body, app secret and constant-time comparison. Reject invalid signatures, and persist/durably enqueue accepted events before returning 200.
6. Read incoming `metadata.phone_number_id`, map to exactly one tenant's configured WhatsAppAccount, normalize sender, deduplicate WhatsApp Message ID, create/update lead, append message, commit transaction and send company-authorized SignalR event.
7. Use a real test phone/message and verify **Meta delivery logs + API logs + database row + live CRM UI**. Retry/replay identical events; confirm no duplicate lead or message.
8. Test unknown phone mapping, unsupported media, malformed payload, customer profile missing, out-of-order event, worker restart, network loss and reconnect.
9. Only then connect a real company number with consent and confirmed coexistence eligibility, if needed. Store long-lived credentials only in the backend secret manager/encrypted storage with keys kept separately. Never paste tokens into Angular/Electron code or Git.

### G3. WhatsApp settings screen requirement

- Show masked connected business display phone, WABA/phone-number mapping with protected identifiers, connection status with **last successfully verified event/health evidence**, last webhook event timestamp, errors/retry state, and authorized disconnect/reconnect workflow.
- Do not show `Connected` simply because a PhoneNumberId string exists. Show `Not configured`, `Verification pending`, `Connected`, `Connection error`, `Disabled` as appropriate; credentials remain inaccessible to ordinary employees.
- Company Admin may configure only its own authorized account(s). Platform Owner may administer onboarding status with explicit policy, not read arbitrary tenant messages.

### G4. Verify with official docs before implementing

- https://developers.facebook.com/documentation/business-messaging/whatsapp/overview
- https://developers.facebook.com/docs/graph-api/webhooks/getting-started/
- https://www.postman.com/meta/whatsapp-business-platform/documentation/du6gzjv/embedded-signup

## H. Antigravity starter message

> Read this entire file, V5 requirements, V12 visual references and V13 approved feature requirements. **FIRST PERFORM ONLY THE PLANNER / FULL QA baseline and provide the traceability matrix, exact environment capability report, high-risk defects, test plan and test fixture/reset strategy.** Do not claim release readiness. After approval, execute real GUI, API, DB, security and Windows tests as specified; fix verified bugs and restart at TEST-001 after every fix. The new Oracle staging and official WhatsApp steps are *separate controlled stages*. **Do not provision Oracle, run non-disposable DB migrations, connect real WhatsApp numbers or purchase services until I explicitly approve those actions.** Produce a final evidence-backed QA report and then a concrete deployment runbook adapted to the *actual repository* rather than inventing endpoint/file names.
