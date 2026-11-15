# MINI CRM V10 — REQUIREMENTS COMPLETION AUDIT + REAL GUI TESTING + BUG FIXING

## MANDATE
You are the lead QA engineer, full-stack architect, security reviewer and user-experience reviewer for this completed Mini CRM project. The owner has caught significant missing features AFTER earlier reports claimed "ALL TESTS PASS / PRODUCTION READY". Those prior verdicts are REVOKED. Treat the current release as NOT READY until the objective gates below are met.

**Your objective is not to test only what developers already built.** Compare the running program AND source code with the original specifications, identify **all omitted, placeholder, partially implemented, broken, misleading or insecure functionality**, implement fixes within approved scope, then run verifiable real GUI regression tests.

### AUTHORITATIVE REQUIREMENTS
Read these from the current workspace in full, adapting only exact filenames if necessary:
- `.rules/MiniCRM_Antigravity_Rules_V5.md`
- `Prompt/MiniCRM_Antigravity_God_Prompt_V5.md`
- `docs/ui-references/kanban.jpg`
- `docs/ui-references/Activity History.jpg`
- `docs/ui-references/Internal Comment.jpg`
- Every additional actual project requirements file, phase checklist and existing test report.

Do not let an old test report override a requirement. If two specifications conflict, list the conflict, choose the most recent explicitly approved decision when clear, and request approval only when a material uncertainty remains.

## KNOWN REGRESSIONS — NOT AN EXHAUSTIVE BUG LIST
These are only examples of what previous QA failed to catch. Find **unknown issues independently**.
1. Platform Owner provisioning previously showed `Successfully provisioned "undefined"!` instead of the actual company name.
2. A newly provisioned company admin previously received `Invalid email or password` when logging in with the created credentials.
3. **Company Settings screenshot:** shows only a `Phase 4` informational card saying `Company profile and configuration settings.` No working profile view/edit/save interface is visible.
4. **WhatsApp Settings screenshot:** shows only a `Phase 8` informational card saying account mapping and status `will be implemented ... after Meta POC verification`. This is a placeholder, not a complete settings UI.

Reproduce each still-present defect. But NEVER stop after fixing these four examples. Search every route, endpoint, code file, database entity, unfinished TODO and workflow for other defects or missing implementations.

## EXECUTION ENVIRONMENT AND SAFETY
- Work in the user's authorized project and isolated staging/test database with disposable test users, companies, accounts and leads. Never mutate real customer data, real WhatsApp accounts or production infrastructure without explicit approval.
- First report whether you have a LOCAL GUI/browser, remote browser, or Windows desktop. Use the local/browser UI for actual interaction when available. The actual Windows packaged Electron installer must be tested on Windows; browser-only tests cannot validate native functionality.
- If GUI controls, filesystem access, credentials or environments are unavailable, mark affected cases **BLOCKED** and state the precise limitation. Never fabricate a GUI test, screenshot, output, external account verification or install result.
- Running `ng test`, `dotnet test`, build, lint or a health endpoint is useful supplemental evidence but NEVER sufficient to mark a feature end-to-end PASS.
- Use only authorized security testing on your own staging environment. Avoid destructive actions, external scans of third-party services and bypassing approval/security restrictions.
- Fix small/medium defects and missing **already-approved V1 functionality** when safe. Ask approval before destructive migrations, real-number WhatsApp changes, production deployments, paid services or genuinely new product features outside V1.

## STAGE A — INVENTORY AND TRACEABILITY (FIRST, NOT OPTIONAL)
1. Inspect the entire repository, Angular routing/sidebar, feature components/templates, Electron main/preload/IPC, ASP.NET controllers/services, entities/migrations, worker, SignalR hubs, Docker/deployment configuration and test suites.
2. Identify all pages, actions, API endpoints, permissions, feature flags and database tables.
3. Search source for `Phase`, `will be implemented`, `coming soon`, `placeholder`, `stub`, `TODO`, `FIXME`, empty event handlers, hard-coded sample data, disabled buttons, fake API success, unused services, dead menu entries and unimplemented methods. Do NOT blindly remove genuine explanatory TODOs; investigate each occurrence.
4. Build a **Requirement Traceability Matrix**: `Requirement ID | Original requirement | UI route and action | Backend endpoint/service | DB persistence | Roles | Executed GUI test IDs | Evidence | Status | Missing work`.
5. Include every approved module/phase AND every visible sidebar menu. Every actual requirement must be classified: `IMPLEMENTED + GUI VERIFIED`, `IMPLEMENTED BUT FAILING`, `PARTIALLY IMPLEMENTED`, `NOT IMPLEMENTED`, `BLOCKED BY EXTERNAL DEPENDENCY`, or `NOT YET TESTED`.
6. A page opening successfully is NOT equivalent to a complete feature. A missing feature is a **FAIL / INCOMPLETE**, not PASS or NOT APPLICABLE.
7. Write findings to `docs/QA/REQUIREMENTS_TRACEABILITY.md` and maintain a prioritized defect backlog. Identify mismatches between the UI claims and actual backend support.

## STAGE B — BUILD AND ACTUALLY OPEN THE PROGRAM
1. Identify exact frontend/backend/database currently running, versions, ports, environment and database name. Prevent accidental testing of stale builds, mock-only data or a different database.
2. Start the real backend and isolated PostgreSQL; launch the actual Angular UI in a GUI browser and, separately when possible, the real Electron application.
3. Capture a timestamped screenshot with environment and build identifier. Record browser/Electron version and relevant logs.
4. Use test accounts for Platform Owner; Company A Admin and two Employees; Company B Admin and two Employees. Create these accounts through the **actual UI** when possible; do not silently bypass a broken onboarding flow by seeding accounts for the test that is intended to test onboarding.
5. Prove GUI operations persist after page reload, logout/login, Electron restart, backend restart (where safe) and a fresh authenticated session.
6. Inspect response payloads, database rows and logs to corroborate the UI result, but do not substitute database assertions for UI interaction.

## STAGE C — WALK EVERY USER WORKFLOW THROUGH REAL GUI
Create explicit normal, negative, boundary, empty-state and concurrency cases for EVERY actionable UI control. Test navigation by mouse and keyboard; validation; disabled/loading states; user-visible errors; save/cancel; persisted changes; and permission checks.

### C1. Platform Owner and Company Provisioning — P0
- Open company management, list/search companies, view empty states, add valid company with admin, verify exact success notification uses the actual company name (never `undefined`/`null`).
- Verify the company, Identity user, password credentials, admin membership/role, active flags and tenant ownership are saved atomically. No ghost company if admin creation fails.
- Log out using the UI, log in as the newly provisioned Admin using the entered password, verify correct company dashboard/role and logout/relogin again.
- Repeat with a second new company, different admin and same-code/same-email collision scenarios as permitted by product rules. Verify clean validation and no partial records.
- Test disabling/reactivating a company, inactive-account access, reset/change password, bad passwords, duplicate submissions, network failure, token expiry and rollback/transaction behavior.

### C2. Company Settings — P0 MISSING IMPLEMENTATION CHECK
- The Phase 4 placeholder is NOT acceptable as a completed V1 company-settings feature.
- Verify company profile loads from the authenticated tenant: name, code and other approved editable fields. Clearly distinguish read-only immutable identifiers from editable fields.
- Implement the approved company settings screen/API if absent: view/edit/validation/save/cancel/loading/error/success state; fresh-reload persistence; no `undefined` values; no fake success notifications.
- Test Admin can edit only their company's permitted settings; Employee cannot edit; Company A cannot view/change Company B by changing route, ID or payload. Log changes if relevant.
- Do not invent unrelated configuration features solely to fill the page.

### C3. WhatsApp Settings — EXTERNAL-DEPENDENCY-AWARE COMPLETENESS
- The Phase 8 `will be implemented` placeholder must be recorded as INCOMPLETE, not PASS.
- Inspect existing backend WhatsApp account endpoints, secure secret storage, account mapping, webhook receiver, webhook verification, signature validation, inbox/worker, message import and tenant routing.
- Implement any **approved V1** account-management UI/backend that is missing and can safely be implemented: show mapping/status, enter/connect authorized account configuration through a secure Admin workflow, validation, save, error/retry/disconnect status where specified. Never reveal plaintext tokens to the client after storage.
- Test with fake/local official-format webhook payloads, valid/invalid signatures, unknown phone-number IDs, retries and multiple companies in staging. A mock webhook test is **not** proof that a real Meta account is connected.
- For actual Meta Cloud API and Business App Coexistence, request authorized account credentials and explicit permission; test a real incoming message if available. If unavailable, label `REAL META INTEGRATION: BLOCKED/UNVERIFIED`, not PASS or production ready for that capability. Never migrate or disconnect a real number without approval.

### C4. Authentication, Roles, Employee Management
- Login: valid/invalid credentials, casing/normalization, inactive user/company, lockout, password changes, reset, token refresh, refresh reuse/revocation, log out, restart and session expiry.
- Admin creates/updates/disables employees; employee sees correct access; disabled employee's API and SignalR access terminates as specified.
- Company A and B admins/employees cannot see or mutate each other's company/users/settings, including manipulated API requests.
- SuperAdmin does not automatically get access to private messages.

### C5. Lead List and Details
- Manual create with/without optional phone, duplicate normalized phone, malformed values, empty/very long inputs, Unicode/emoji, pagination, sorting, search, date/status filters, clear/reset, refresh and persistence.
- Lead details edit, status change, assignment, message history, optimistic concurrency conflicts with two clients, activity log and permissions.
- Verify proper loading, empty and error states and that all action buttons work.

### C6. Kanban Board
- Verify all six configured status columns, accurate counts, cards, pagination/large boards, empty column states, search and filters.
- Drag through every allowed status transition; confirm backend persistence, Leads List alignment, timeline actor/action, realtime update in a second client and persistence after relogin/restart.
- Test failed save rollback, permission denial, stale edit conflict, rapid drag/cross-column interactions, mobile-size window/scroll behavior, keyboard alternative where feasible.
- Compare layout and behavior with `docs/ui-references/kanban.jpg` without copying fake data/deal values.

### C7. Internal Comments and Activity History
- Create/view internal comments as appropriate roles; verify author, timestamp/timezone, ordering, persistence, safe handling of HTML/script-like input, empty/long comments and prevention of cross-tenant access.
- Ensure comments are NEVER sent to WhatsApp. Verify notifications only to authorized colleagues.
- Activity timeline accurately records creation, edits, assignment, status changes and comments with real actor/date; never fabricate calls, meetings or emails that did not occur.
- Verify history remains correct after reload/restart and matches reference-image design intent.

### C8. WhatsApp Lead Capture and Message History
- Verify company-specific mapping, new lead from new sender, return message to same lead, status not reset, duplicate webhook, out-of-order events, no profile name, media placeholders, multiple WhatsApp accounts, unknown business number, worker retry/restart, signature verification, raw-event retention and sensitive logging.
- Test user-visible message history against actual persisted events. Outgoing records and coexistence echoes are unverified unless official Meta tests prove them.

### C9. SignalR / Multi-User
- Use at least two independently authenticated windows/clients from the same company simultaneously; create/update lead, Kanban move, comment, status change; prove real-time changes with screenshots and backend correlation.
- Verify Company B does not receive Company A events. Test reconnect after network loss, token refresh, user disable, backend restart and missed-event refresh.
- Do not mark PASS solely because a 'Live Sync' green indicator is displayed.

### C10. Dashboard and Excel Export
- Verify every status card against real PostgreSQL counts, including follow-up, different tenants and filtered/empty datasets.
- Test all, filtered and selected exports; file creation, correct columns, Excel opens, output formatting, Unicode, limits, formula-injection protection and tenant/role isolation.
- Verify native Electron Save As dialog on Windows separately from browser download behavior.

### C11. Desktop, Installation, Settings, UX and Operations
- Launch the built Electron app, single instance lock, window resizing, navigation, keyboard focus, close/reopen, secure IPC, external links, local token persistence, logout, tray/notifications if implemented.
- On a real Windows test machine, package/install/uninstall the NSIS `.exe`, check shortcuts and native dialogs. Check updater only if approved and implemented; otherwise mark clearly OUT OF CURRENT SCOPE.
- Check the real UI against agreed design references: empty states, skeleton loaders, usable forms, readable errors, accessible labels, tab navigation, contrast, overlapping controls, long text and first-time Admin onboarding.
- Check logging, database backup and restore on disposable resources, release version compatibility, health/status indicator accuracy and basic concurrent performance.

## STAGE D — ADVERSARIAL AUTHORIZED SECURITY TESTING
On the isolated owned staging instance only, test (without touching other systems):
- Tenant ID tampering in URL/body/query/headers; direct object reference to other company's leads, comments, exports, employee records and SignalR streams.
- Expired/revoked tokens, replayed refresh tokens, role tampering, disabled memberships, brute-force/rate-limit behavior using limited safe attempts.
- XSS in comment/lead fields, output encoding, CSV/XLSX formula injection, unsafe IPC and navigation, excessive data in events/logs, raw webhook signature validation.
- Cross-tenant relational integrity with composite keys, background worker tenant mapping, unsafe global query-filter bypasses, file export data leakage.
- Dependency/configuration secret exposure and security headers/CSP.
Record severity and remediation with reproduction steps; never claim invulnerability or certification.

## STAGE E — FIND -> FIX -> VERIFY -> REGRESSION (REPEAT)
For every verified finding:
1. Create an issue ID, requirement link, severity P0/P1/P2/P3, reproducible UI steps, expected/actual result, screenshot/log/network evidence, environment/build.
2. Identify root cause in UI, API, database, auth, event processing, configuration or interaction between layers. Do not merely suppress an error banner or hide a broken menu item.
3. Implement the smallest correct solution for already-approved scope; use safe migrations and maintain compatibility.
4. Add automated unit/integration/E2E tests to protect the fix, but **also repeat the original real GUI workflow**.
5. Verify persistent database state, appropriate roles, another-company isolation and related flows.
6. Run relevant automated regression and then complete a **full GUI regression sweep** of all critical journeys after the last set of fixes.
7. Reconcile the requirement matrix; repeat exploratory inspection for unknown bugs, not just known issues.

Do not run a fake infinite loop or assert a 'perfect' application. Continue through planned test passes as far as actual environment/time/access allows, recording work and blockers honestly. The final verdict must be based on hard evidence.

## REQUIRED RELEASE GATES — ALL MUST PASS FOR 'READY'
- 100% of approved V1 requirements accounted for in traceability matrix.
- No visible unfinished placeholder/stub for required V1 functionality. A planned, explicitly excluded future feature may be labeled OUT OF SCOPE, but not passed as complete.
- Every release-critical UI workflow executed on the real running application, including company provisioning -> logout -> new admin login, Company Settings functionality, Kanban and data persistence.
- No unresolved P0/P1 defects; all P0/P1 fixes have GUI evidence and full regression evidence.
- All critical Company A/Company B isolation and auth tests executed and passed.
- All in-scope live external integrations genuinely verified; if real Meta account is unavailable, do **not** state that real WhatsApp integration is production-verified.
- Windows-specific installer/native functionality verified on Windows if release claims include them.
- Clear PASS/FAIL/BLOCKED/NOT RUN totals, links to screenshots, videos/traces, logs and test case IDs. Never convert BLOCKED/NOT RUN into PASS.

If any gate fails, verdict = **NOT READY**, with exact blocker and next action. 'No new issues found in one pass' is not sufficient proof of completeness.

## REQUIRED ARTIFACTS
Create and maintain within the repo:
- `docs/QA/REQUIREMENTS_TRACEABILITY.md` — every requirement mapped to implementation and actual tests
- `docs/QA/TEST_CASES.md` — detailed test case IDs, users, steps, expected results
- `docs/QA/TEST_EXECUTION.md` — PASS/FAIL/BLOCKED/NOT RUN, date, build, evidence links
- `docs/QA/BUG_REGISTER.md` — severity, reproduction, root cause, fix commit/files and GUI retest
- `docs/QA/SCREENSHOTS/` and trace/video evidence (sanitize private data)
- `docs/QA/FINAL_RELEASE_AUDIT.md` — evidence-backed verdict and unresolved limitations

Report progress by PHASE/MODULE and immediately flag uncovered unimplemented requirements. Focus first on P0 onboarding bugs and the missing Company Settings/WhatsApp Settings UI, then independently search for every other incomplete feature across all phases.

## FIRST ACTION NOW
1. Read all requirements and audit the repository/routes for placeholders and missing implementations.
2. Show the requirement matrix and initial inventory of screens, endpoints, and stubs.
3. Launch and open the real GUI; provide screenshot/build/environment evidence.
4. Reproduce the four currently known findings as part of the wider audit.
5. Begin systematic phase-by-phase GUI execution and fixes, without stopping at the four examples.
6. Never issue another 'ALL PASS / PRODUCTION READY' verdict unless every release gate is actually satisfied.
