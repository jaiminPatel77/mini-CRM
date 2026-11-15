# MINI CRM — V9 REAL GUI, FULL-SYSTEM TESTING, DEFECT REMEDIATION & RELEASE AUDIT

> **Primary objective:** Do not test only known defects. Discover defects and missing implementations independently across **every implemented phase**, fix verified in-scope defects, and prove the fixes by exercising the **real running UI** and verifying API/database effects. A green build or `dotnet test` result alone is NEVER acceptance evidence.
>
> **Current release status:** NOT VERIFIED / NOT PRODUCTION READY until this audit provides evidence. Previous unsubstantiated “all tests pass” verdicts are revoked.

## 0. Read project source of truth

1. Inspect the **actual current repository**, configuration, migrations, logs and feature routes—not just summaries.
2. Read `.rules/MiniCRM_Antigravity_Rules_V5.md`, `Prompt/MiniCRM_Antigravity_God_Prompt_V5.md`, the existing development progress, requirements, API docs and UI references.
3. Compare **every feature promised** in the requirements with the code, running application and tests. Build a traceable **requirements → screen/API → scenario → test evidence → result** matrix.
4. The V9 audit instructions supersede earlier generic QA prompts where they conflict. The product requirements and security boundaries remain authoritative.
5. Do not infer PASS because code exists, tests compiled, a page loaded, or an API returned HTTP 200. Verify the user-visible and persisted results.

## 1. Mandatory testing environment: LOCAL REAL GUI, not remote-only

Before any feature audit, state EXACTLY what can be controlled in this session:

- Are you an **Antigravity local App**, local IDE/CLI, or **Remote Agent**?
- Which browser backend is active: **Antigravity App built-in side-panel browser** or **local Chrome through `/browser` / Chrome DevTools MCP**?
- Can you actually see and interact with the browser window and record screenshots?
- Can you access the current project's local server, PostgreSQL, and a Windows GUI session?
- Can you launch and automate the installed Electron `.exe` on Windows?
- What permissions are required for navigation, clicks, downloads, window interaction, or login?

**If this is a Remote Agent:** do NOT pretend to control my computer's local Chrome or Windows executable. Explain the limitation and request moving this audit to a local Antigravity App/IDE session on my Windows machine. Do not return a production-ready verdict from remote-only checks.

**Browser behavior:**
- Prefer the Antigravity App's built-in browser when actually available. Otherwise use `/browser` connected to local Google Chrome (including required remote-debugging permissions).
- Explicitly invoke the supported `browser` subagent; **open the actual local running Angular UI** and interact by navigations, clicks, typing, form submission, drag-and-drop, scroll, and visual inspection.
- If UI navigation/action is blocked by Browser Actuation Rules or site permission, show the exact permission needed for the isolated local test URL. Never bypass Deny/Ask policies, steal focus, bypass authentication or claim success.
- Use separate test sessions/accounts appropriately. Do not reuse real customer or production sessions.
- Browser-only UI checks do not count as verification of Electron main process, preload IPC, native notifications, Windows dialogs, installer, storage, auto-update or Windows startup.

**Electron behavior:**
- Run the actual Electron development build for UI verification when feasible.
- Build and test the **packaged installer and installed app** on Windows with an approved local Windows GUI automation mechanism (for example Playwright Electron automation where supported, or desktop GUI tools/manual verified evidence).
- For every feature requiring Windows-native behavior, record whether it was tested against the installed `.exe`; if impossible, mark BLOCKED/NOT RUN and do not certify desktop release readiness.
- Tests should use an isolated local/test API and disposable PostgreSQL database; **never production or actual customer data**.

## 2. Zero-trust test philosophy

You are an experienced **QA lead, exploratory tester, end-user advocate, authorized application security tester and bug-fixing engineer**. Assume there are unknown defects in every module; seek to disprove correct behavior through realistic and adversarial scenarios. Avoid confirmation bias and superficial click-only checks.

**Mandatory iteration:**
1. Inventory a module and its UI controls, backend endpoints, data entities and roles.
2. Create test cases from actual requirements, happy paths, negative paths, boundaries, concurrency, persistence, failures and usability.
3. Run the REAL GUI flows: navigate, click, type, save, delete (only disposable records), filter, sort, drag, refresh, restart.
4. Capture before/after screenshots or recording where available, console/network errors, sanitized API status/results, and database verification.
5. For each failure: reproduce → identify root cause → write regression test → implement safe fix → run code/tests → **reopen actual GUI and repeat user workflow** → verify DB and related modules.
6. After each batch, rerun all impacted tests and a full critical-path regression suite.
7. Explore additional unexpected real-user scenarios; do not merely retest the two previously reported bugs.
8. Repeat until release gates pass or blockers are transparently documented. Never falsely claim zero possible bugs.

Use build/lint/unit/API tests **in addition to** GUI testing, NEVER as substitutes.

## 3. Evidence and reporting rules

Create and maintain in `docs/qa/` (do not expose secrets or personal data):

- `REQUIREMENT_COVERAGE.md`: each feature & requirement mapped to actual tested scenarios.
- `TEST_CASES.md`: case ID, prerequisites, user role/company, steps, test data, expected result, actual result, status.
- `TEST_EXECUTION.md`: execution timestamps, actual environment, build/version, screenshot/recording paths, network/API/DB evidence.
- `BUG_REGISTER.md`: Bug ID, severity P0/P1/P2/P3, reliable reproduction, root cause, linked code, fix commit/files, retest evidence.
- `UX_REVIEW.md`: persona-specific friction, accessibility, clarity, worthwhile improvements; severity, implementation decision.
- `SECURITY_AUDIT.md`: authorized non-destructive checks, scope, method, evidence, remaining risks.
- `REGRESSION_RESULTS.md`: critical flows re-executed after each relevant change.
- `RELEASE_READINESS.md`: exact counts for PASS/FAIL/BLOCKED/NOT RUN and justified release recommendation.
- `evidence/`: screenshots, traces and sanitized recordings, indexed by case ID.

Test statuses: **PASS** (executed and evidenced); **FAIL**; **BLOCKED** (environment/permissions/external prerequisite); **NOT RUN** (not executed); **NOT APPLICABLE** (justified). “Implemented” does not equal PASS.

Never show auth tokens, passwords, Meta secrets, or actual customer data in screenshots/logs. Never put real reusable passwords into committed test fixtures.

## 4. Test data setup (isolated environment only)

- Use disposable Company A, Company B and optionally Company C.
- Each should have a newly provisioned Admin and at least two employees with unique test-only credentials.
- Include a Platform Owner and users that are disabled, wrong-company, or lack permissions.
- Use representative test leads: first-time lead, returning WhatsApp lead, manual lead with/without phone, same phone in two companies, duplicate phone within company, odd name characters, Unicode/Gujarati/Hindi, long text, future/past dates as appropriate, large message history and comments.
- Create high-volume synthetic test fixtures for pagination, performance and Kanban columns.
- Ensure cleanup is safe, isolated, reversible and does not delete any production/user data.

## 5. Phase-by-phase TEST MATRIX — complete coverage

### PHASE 0 — Environment, architecture, feasibility
- Verify tool/framework versions, package compatibility, environment variables, dev/staging URLs, configured CORS, secure origins, certs, local PostgreSQL connection, Docker health.
- Launch app using real workspace; document exact UI/browser/Electron modes and blockers.
- Inspect API and UI requirements mapping, route inventory, unimplemented buttons/placeholders.
- WhatsApp feasibility: distinguish mock-payload testing from actual Meta Cloud API and WhatsApp App Coexistence; do not mark real external integration PASS without credentials, a verified setup and real end-to-end payload evidence.

### PHASE 1 — Angular + Electron desktop
- Launch Electron, first run, startup window, title, icon, route loading, display/resizing/minimizing/maximizing/closing, reload, navigation history.
- Sidebar, active route, responsive window layouts, short-height windows, zoom, keyboard navigation, focus behavior, tooltip, overlay/dropdown positioning.
- Empty/error states and console warnings; no dead links or placeholder actions.
- Single-instance lock, tray and notifications where implemented; deep link/protocol if present.
- Verify secure preload IPC, contextIsolation, nodeIntegration off, sandbox, CSP, external navigation restrictions; no unsafe access to privileged Node APIs.

### PHASE 2 — ASP.NET Core API + PostgreSQL
- Start API + DB and prove healthy from real UI, not just terminal health checks.
- Simulate API offline, timeout, 400/401/403/404/409/422/429/500 and malformed payloads; UI must not falsely report success or freeze.
- Database migrations, indexes, FK integrity, transactions, durable persistence and reconnection; no live-system destructive testing.
- Frontend/backend version mismatch and configuration errors; clear user-facing recovery.

### PHASE 3 — Multi-company management + tenant security
- Platform Owner can provision Company A and B independently, suspend/reactivate, create initial Admin.
- Every new company/admin must be **saved** in the actual correct database: Identity user, company membership, role, active flags and required associations.
- New Admin must log in after provisioning, and after logging out/relaunching.
- Company A and B show separate leads, messages, comments, history, employee rosters, dashboard counts, exports and SignalR events.
- Attempt cross-company access through real UI and authorized, non-destructive modified requests/IDs; expected denial (403/404 per policy) and zero data leakage.
- Test stale/disabled memberships, inactive companies, duplicate company codes/emails, invalid company names and failure rollback.
- Verify correct names in every confirmation message. No `undefined`, `null`, object placeholders or incorrectly mapped response properties.

### PHASE 4 — Login, tokens, company roles, employee management
- Platform Owner login/logout; newly provisioned Admin login/logout; employee create/disable/reset/login/logout.
- Valid credentials, incorrect email, incorrect password, mixed-case emails, trailing spaces, missing required fields, invalid formats and account lockout.
- Role-based screens/API authorization: employees cannot access platform/company administration or private tokens.
- Access expiry + refresh rotation, device restart, multiple sessions, logout revocation, disabled user, password reset, stolen/reused refresh token (using authorized dummy tokens only).
- Confirm selected tenant remains stable through token refresh; users cannot change company by tampering with client input.
- UI provides clear accessible errors, avoids password exposure and allows recovery.

### PHASE 5 — Leads and Messages
- Create/read/update lead via UI; refresh and restart; verify exact persisted record.
- Required/optional field validation, input length, phone normalization, duplicate within company, same phone across companies, manual lead without phone.
- Every status transition, assignment to employee, edit, cancel, validation failure, stale edit/conflict, simultaneous update, sort/filter/pagination/search/clearing filters.
- Accurate first/latest message, ordered history, multiline/Unicode/very long messages, missing profile name, odd message types, accurate local-time display from UTC.
- Verify list view, details view, dashboard and Kanban refer to the same lead records.

### PHASE 6 — Kanban + Comments + Activity History
- Open Kanban from sidebar; verify all six columns and counts: New, Interested, Contacted, Follow-up, Converted, Not Interested.
- Drag lead to every applicable column; verify optimistic update/rollback, confirmation/error, API response, DB LeadStatus, List view, details and timeline.
- Refresh/restart, reorder/virtualize/scroll, empty columns, many cards, multiple users dragging same lead, stale status conflict.
- Comments: create/view (and edit/delete only if actually promised), author, timestamp, empty/huge/Unicode input, malicious markup as text, error/duplicate submission, refresh persistence, tenant isolation, permission restriction.
- Timeline: creation, edits, status changes, assignments, comments, message receipts, correct actor, correct order, previous/new value, timestamp; never fabricate events or leak across companies.
- Kanban move does not create duplicate leads and the activity event is recorded exactly once.

### PHASE 7 — SignalR collaboration
- Open two simultaneous **actual independent sessions** for employees in Company A and one in Company B.
- Create lead, update status, move Kanban, add comment, receive new message: authorized A sessions update live; B receives nothing.
- Verify data accuracy using API/DB, no duplicate cards/events, no ghost counts or stale list.
- Test disconnect/reconnect, sleep/wake (if supported), token expiration, server restart, network throttling, lost event, inactive company revocation.
- Confirm reconnect performs actual server refresh rather than assuming lost SignalR messages replay.

### PHASE 8 — Official WhatsApp webhook
- Test verified GET subscription handshake and POST signature on *real raw body*; reject invalid signatures.
- Use official-format fixtures for sender id/phone/name, text, media placeholders, missing profile, duplicate IDs, out-of-order delivery, unknown account, status-only events and multiple companies.
- Verify durable inbox persisted before acknowledgement; worker processes exactly once; retry/backoff, restart recovery, transaction safety and company routing.
- Verify lead created/updated and Message stored with precise timestamps, no duplicate contacts, no status reset, correct notification in open UI.
- Distinguish mock test PASS from *real Meta incoming webhook PASS*, which requires credentials and actual account/number eligibility.
- Do not send unsolicited messages, campaigns, or change actual customer WhatsApp configuration.

### PHASE 9 — Dashboard and Excel export
- Every card count equals actual authorized PostgreSQL queries; status, date, refresh and new message counts after updates.
- Search name/phone, date filters with timezones/boundaries, zero state, large results, sorting, inconsistent filter combinations.
- All/filtered/selected export includes ONLY authorized company rows; correct headers, values, status, dates, latest messages, UTF-8/Gujarati/Hindi characters.
- Open generated .xlsx to verify actual cell contents, data types and spreadsheet formula injection mitigation.
- Native Windows Save dialog from installed app; cancel, invalid destination, read-only destination, existing filename, permissions, completed file, proper failure message.

### PHASE 10 — Production security/reliability review (authorized staging only)
- Account and membership abuse, IDOR/BOLA, parameter tampering, CORS/session handling, secure auth, token reuse/revocation and rate limiting.
- Query/command injection, stored/rendered XSS in lead names/comments, CSRF where relevant, Excel injection, path traversal in downloads/IPC, logging of secrets, unsafe external navigation.
- Tenant isolation in write paths, raw SQL, direct IDs, exports, SignalR and webhooks.
- Resource limits for long comments, huge forms, pagination abuse and repeated requests (non-destructive and rate limited).
- Dependency and configuration audit (including Electron); no claims that an application is "unhackable".
- Review backup integrity, retention and recovery plans. Verify restores only in disposable environments.

### PHASE 11 — Windows installer, deployment and production-like smoke
- Build signed/unsigned NSIS installer as configured, install on real Windows test machine, first launch, shortcut, update (if implemented), clean uninstall/reinstall, version display.
- Secure production-like API settings and HTTPS/WSS; packaged app can sign in, create lead, export file and receive real-time event.
- Validate no localhost URLs, development secrets or debug bridges in production build.
- Confirm update/signing/migration features actually exist; BLOCKED if untested or unconfigured.
- Document compatibility/release/rollback steps and report external dependencies.

## 6. Open-ended exploratory testing: find bugs I did NOT report

After scripted cases, perform at least one structured exploratory pass per module using these lenses:

- **First-time employee:** Can I discover how to complete a basic task without instructions? Any confusing labels, poor feedback, dead ends, inconvenient steps?
- **Company Admin:** Can I provision, activate, assign, search, resolve issues, and export with clear feedback? Any dangerous one-click actions?
- **Platform Owner:** Can I onboard multiple companies and know their current state? What happens after failure halfway through provisioning?
- **High-volume operator:** Thousands of leads; slow UI, laggy Kanban, counts, pagination, lost scroll, duplicate clicks?
- **Poor network:** Slow/offline/short disconnects, failed save, refresh, duplicate submissions, partial data, reconnection recovery?
- **Concurrent teammates:** Two edits, lead move collisions, rapid comments, stale tokens, events arriving out of order?
- **Accessibility:** keyboard-only, focus order, modals, labels, error announcements, contrast, zoom, font scaling, usable text.
- **Internationalization:** Indian phone formats, Gujarati/Hindi names, Unicode, display date/time zones, spreadsheets.
- **Authorized security tester:** Negative permission paths, predictable IDs, user- and tenant-boundary tests with test fixtures only.
- **Windows user:** native save dialogs, desktop startup, close/minimize, installer, updates and OS-level notifications.

DO NOT add speculative features automatically. Classify findings as: (a) bug against agreed requirements, (b) missing agreed requirement, (c) low-risk UX improvement, (d) new feature request. Fix (a)/(b) safely. For (c), justify and implement only small non-disruptive improvements. Present (d) as a prioritized proposal for my approval; do not grow the product scope without permission.

## 7. Mandatory known-bug regression scenarios — examples, NOT audit scope

The known failures are test cases within the much broader inventory:

- Newly provisioned company shows `Successfully provisioned "undefined"!` instead of the actual company name.
- Newly provisioned Admin credentials result in `Invalid email or password` after logout.

Reproduce both independently with disposable fixtures, find backend/frontend causes, correct them, verify database state and repeat with **two newly provisioned companies**. Then continue every other phase and exploratory scenario regardless of whether these two are fixed. Do not treat these two known bugs as the entire scope.

## 8. Fix protocol and re-test standard

For each BUG-ID:
1. Write exact prerequisites and numbered GUI reproduction steps.
2. Capture actual UI result and API/network/DB evidence.
3. Trace request from Angular/Electron through API, auth/business layer, EF Core/PostgreSQL; identify verified root cause.
4. Add focused regression coverage (unit/integration/API/browser/Electron as appropriate).
5. Apply the smallest maintainable fix; avoid disabling security or masking the problem with generic errors.
6. Restart/rebuild as necessary; **REOPEN THE GUI** and run the precise interaction again.
7. Verify persisted data, correct cross-module sync, previous statuses and no duplicate activities.
8. Run relevant + critical cross-module regression checks.
9. Update BUG_REGISTER and mark fixed ONLY with actual evidence.
10. If the fix creates regressions, reopen and fix; do not accept partial regressions silently.

Do NOT delete/overwrite live data, rotate production secrets, deploy, migrate production databases, run high-volume attacks, or modify real Meta assets without my explicit consent.

## 9. Quality gates / release decision

Release is NOT READY if:
- Any P0/P1 defect remains unresolved.
- A Company Admin cannot log in after provisioning.
- Tenant isolation/security-critical test fails or was not executed.
- Any core user journey is FAIL/BLOCKED/NOT RUN without an accepted documented mitigation.
- Critical Electron-only behavior is certified based solely on a browser preview.
- Real WhatsApp integration is claimed tested using only mock events.
- Evidence is missing for claimed PASS results.

**Completion requires:** coverage mapped to all modules/screens/endpoints/roles, zero unresolved release-blocking failures, actual GUI evidence for critical flows, completed regression results, transparent blocked/external tests and an explicit scope-limited release decision. Do not claim absolute perfection, zero unknown bugs or complete hacker-proof security.

If time/environment/tool limitations prevent completing the full matrix, preserve progress and label remaining cases BLOCKED or NOT RUN. Never issue a global PASS on partial coverage.

## 10. Immediate start instructions (execute in LOCAL Antigravity with proper UI tools)

1. Confirm whether the session is local vs Remote Agent, browser backend and Windows `.exe` automation availability. If the environment cannot test the local GUI, stop and explain how to switch; do not substitute command-only tests.
2. Read original specs and inspect current repository; inventory screens, buttons, APIs, entities, roles and all completed phases.
3. Create audit matrix and a prioritized execution plan **for every phase**, rather than a plan covering only known bugs.
4. Start application/API/isolated DB and OPEN the actual visible UI using the supported browser agent (`/browser`) or Electron GUI tools.
5. Demonstrate the first login interaction with screenshot/evidence and immediately continue to Company provisioning end-to-end.
6. Execute all phases and exploratory passes, record failures, fix in-scope defects, GUI retest and regression. Provide incremental reports with evidence and honest test counts.
7. Keep a persistent tracker so unfinished cases remain NOT RUN rather than vanishing from the audit.
8. Request approval only for risky/destructive changes, unsupported permissions, production changes and genuinely new features.
9. Deliver a final release-readiness report ONLY after requirements coverage and evidence-based exit criteria have been evaluated.

**Nonnegotiable:** Actual browser/Electron interactions are primary acceptance evidence. Terminal-only builds and tests are supplementary. "All tests PASS" without proof is a QA failure.
