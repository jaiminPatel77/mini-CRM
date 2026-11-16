# Mini CRM V15 — Lead Status, Jira-Style Assignee, Global Dropdown UX & Full GUI Regression

## ROLE / OBJECTIVE
You are the senior Angular/Electron engineer, ASP.NET Core architect, PostgreSQL/EF Core engineer, QA lead, accessibility engineer, and authorized application-security reviewer for the EXISTING Mini CRM codebase.

**Task:** Correct the Lead Details status-selector bug shown in the supplied screenshots; implement a polished Jira-like **Assigned To** control; standardize reliable dropdown/popover behavior across every Mini CRM page; audit the underlying permissions, API, database and real-time synchronization; open the real app and perform comprehensive GUI testing, defect fixes and regression verification.

**Scope boundaries:** Work inside the existing project. Preserve the existing architecture, data and working features. Do not create a new app, replace the database, fabricate dashboard metrics, or implement unapproved business features. Do not claim that any test passed unless actually executed. Never run destructive or security stress testing against production or other companies' systems. Use disposable seeded data in an isolated test environment.

## INPUTS TO INSPECT FIRST
1. `.rules/MiniCRM_Antigravity_Rules_V5.md`
2. `Prompt/MiniCRM_Antigravity_God_Prompt_V5.md`
3. The latest approved implementation/QA specifications already in the workspace (including V12/V13/V14 when available), treating this V15 as the PRIMARY instruction for this focused upgrade.
4. The user-supplied screenshots of Lead Details showing a blank or unsynchronized status trigger and unpolished open status menu.
5. The actual Angular/Electron source, lead-detail components, shared controls, API DTOs, services, EF Core entities/migrations, authorization policies, SignalR hub and tests.

**First preserve current work:** inspect editor unsaved buffers, Git status and diffs. Save all intended buffers safely; do not discard changes. Use a working branch/restore point as appropriate. Do not commit/push unless explicitly authorized. Review file diffs before edits.

## 1. ANALYSIS BEFORE CODING
Produce a concise issue report with code locations and evidence covering:
- Why the current status trigger appears blank/incorrect or fails to show the newly selected value.
- Whether status values differ between frontend strings, status enum/DTO, persisted database values, route refresh, signals/forms, and SignalR state.
- Whether saves are awaited, are falsely confirmed, or fail silently.
- Whether the control is an OS/native `<select>` or a custom popup and why it does not match the approved design.
- Current assignee entity, API endpoint, database FK, permission rule, concurrency model, activity recording, and availability of active employees.
- Inventory every dropdown, combobox, context menu, filter, date picker, notification popover, profile menu and sidebar flyout throughout the product, with close-on-outside behavior and keyboard support.
- Any related blockers in tenant isolation, status mapping, validation, logging, data binding and accessibility.

Do not infer a root cause from screenshots alone. Confirm it in the code/runtime and document the cause before fixing it.

## 2. STATUS SELECTOR — REQUIRED DESIGN & FUNCTIONALITY
In Lead Details, place a clear label **Status** and a visible pill-like button showing the **exact persisted current status** plus chevron. Never render an empty or misleading selection. If data is loading, show a skeleton/disabled control; on error show a truthful retry state.

Approved statuses, using a single typed canonical mapping shared by list/board/details:
- New
- Interested
- Contacted
- Follow-up
- Converted
- Not Interested

Use the existing backend enum/IDs as the source of truth. Normalize labels only in a dedicated mapping layer, do not create inconsistent magic strings. Unknown status must display a safe explicit fallback and log a diagnostic; never invent a status.

Open menu:
- Visually aligned to trigger; matches approved Mini CRM design tokens, radius, shadows, border, spacing and typography.
- Each option has label and optional semantic color dot; current option has clear selected checkmark/highlight.
- Correct overlay stacking over the lead drawer and no clipping, overflow or viewport-edge truncation.
- Arrow keys/Enter/Space/Escape; tab order, visible focus, ARIA accessible labeling; screen-reader announcement of selected value.
- Close on selecting an option, click/tap outside, Escape, relevant navigation, or closing the lead drawer.
- Clicking inside the menu does NOT close it prematurely.
- If already selected, do not send an unnecessary update.
- Show saving state while request is pending; prevent accidental duplicate submissions.
- On success: read/confirm persisted value (response or fetch), update trigger, Lead Details, Leads List, Kanban card/column, dashboard counts, Activity Timeline and authorized SignalR clients.
- On API failure or conflict: display clear error, revert stale optimistic state or fetch authoritative value; never display a false success toast.
- Close-and-reopen, reload, sign out/in and app restart must show the stored value.
- Handle stale concurrent edits using the existing version/concurrency contract; do not overwrite unrelated fields.

**Implementation choice:** Prefer the existing established component library if it meets the interaction/design requirements. Otherwise create one reusable accessible typed Angular component using Angular CDK Overlay/connected overlay or another supported, well-tested accessible select/combobox. Avoid unsafe global click listeners and independently reinvented dropdowns scattered across pages. Verify selected-value binding for both primitive and object-valued controls.

## 3. ASSIGNED TO — JIRA-INSPIRED LEAD ASSIGNMENT
Add an obvious **Assigned To** control in the Lead Details Overview (header and/or Lead Information panel) with:
- Avatar or initials, display name, chevron and **Unassigned** fallback.
- Click to open a clean searchable assignee picker; search employees by name/email where allowed.
- Keyboard navigation; clear selected check; empty state, loading/error state, Escape and outside-click dismissal.
- Only show permitted, currently active, eligible members of the **same company**. Do not expose other companies' employees.
- Single-assignee in V1. Allow **Unassigned** (null). Optional "Assign to me" action only if permitted by the authorization policy.
- Assigning a lead is distinct from creating an employee. Company Admin creates employees in Employee Management.
- Company Admin can assign/reassign/unassign company leads. Employee assignment privileges must follow the actual approved role policy; do not silently grant expanded privileges. If policy is ambiguous, propose a safe explicit rule for approval.
- Search, page, and restrict user lists on the backend; do not load all employees from other companies and filter client-side.
- Persist `AssignedToUserId` (nullable) through a tenant-authorized endpoint such as `PATCH /api/leads/{leadId}/assignee` carrying `{ assignedToUserId: string | null, version: ... }`; reuse existing endpoint if already appropriate.
- On backend validate lead ownership, active membership and role, company activation, concurrency, and assignee eligibility. Deny cross-tenant ID swaps even when requested directly through the API.
- Record a `LeadActivity` including actor, previous and new assignee, timestamp and company. Notify only authorized SignalR recipients; minimize personal data in events.
- Update assignee everywhere: Lead Detail, Leads List, Kanban cards, Admin/Employee dashboard and any assigned-leads filters. The other employee should see updates without manual refresh (and reload on reconnect).
- Verify behavior when assigned employee is deactivated: preserve truthful historical attribution but prevent new assignment to inactive users; present an explicit current state according to the agreed business rule.
- Enforce transactions/concurrency; don't accidentally overwrite a recent status change when updating assignee.

## 4. GLOBAL DROPDOWN / POPUP STANDARD
Audit and fix **every relevant UI control**, not just status or assignee:
- Role/profile/company selector; notification bell; filters, sort; date range; table action menu; lead status; assignee; employee role/status; Kanban context menus; export options; company/user limit pickers; announcement targets and recipients; any other popovers.
- Standard opening and closing: click trigger to toggle; click outside to close; Escape to close; selecting an item closes single-select menus; Tab follows predictable navigation; one ordinary top-level dropdown open at a time unless nested design explicitly requires otherwise.
- Do not close parent dialogs when interacting within their dropdowns or closing nested popovers.
- Preserve focus and accessibility; avoid trapped keyboard or invisible overlays.
- Ensure proper portal stacking, scroll/resize repositioning, viewport fallbacks, touch, zoom, and Electron window resizing.
- For modal forms, outside click should close a *dropdown*, not silently discard an unsaved form.
- Document shared dropdown design tokens and test cases. Avoid replacing all native selects unnecessarily; only standardize those requiring custom appearance or behavior.

## 5. COMPLETE REAL-GUI TEST MATRIX
Open the actual app in a supported local browser/Angular preview AND test the packaged Windows Electron application for native features. Browser-only testing does not validate Electron features. Use the actual UI, including clicks, keyboard, typing, scrolling, resizing, drag-and-drop and focus transitions. Run all tests on isolated test accounts and PostgreSQL fixtures.

### Status tests
- Status menu opens on current persisted value for each of the six statuses.
- Change every status to every other status, at least a representative complete transition matrix (including New -> Interested and back); verify no stale blank value.
- Selected indicator correct both before and after mutation.
- Close via outside click (drawer content, overlay backdrop and sidebar), Escape, navigation, and drawer close.
- Click inside menu; choose existing value; rapid changes; duplicate clicks; slow API; 401, 403, 404, 409, 422, 500 and network disconnect.
- Reload, reopen, switch leads, sign out/in, restart Electron, and compare to PostgreSQL.
- Confirm list/board/counts/history/other connected user always agree.

### Assignment tests
- Unassigned -> employee A -> employee B -> Unassigned; state persists and correct name/avatar renders.
- Search by name; no results; many employees; inactive employee excluded; only active same-company users.
- Employee permission tests and cross-company assignee ID rejected (403/404 without leaking user existence).
- Concurrent status change versus assignee change; expired JWT; deactivation and last-admin edge cases.
- Audit trail and SignalR state; cross-tenant broadcasts prohibited.

### Dropdown tests across every route
- Inventory each popup and execute open/close on click-outside, Escape, selection, keyboard and tab navigation.
- Test interactions inside drawers/modals, tall pages and scrollable areas.
- Test zoom 80%, 100%, 125%, 150%, 200%; common Windows/Electron viewport sizes; high-DPI where available.
- Test popup near top/bottom/right edge, nested menus, browser click on scrollbars, and click in blank overlay.
- Verify one intended active sidebar link and no stale menu after route switch.

### Whole CRM regression (after any fix)
- Platform Owner company provisioning, first Admin login, limits, company list, announcements and targeting.
- Company Admin employee creation/deactivation, company/WhatsApp settings, leads, assignees, notifications.
- Employee authorized leads, status changes, comments, activity, Kanban, messages, exports and permissions.
- Correct dashboard metrics, zero/empty/error/loading states; no fake sample data or hardcoded percentages.
- WhatsApp validated webhook mock integration plus real Meta E2E only when authorized credentials are provided; idempotency, out-of-order, retry and worker restart.
- SignalR two-client sync, revocation and reconnection.
- Exports, privacy, tenant isolation, role restrictions, stored input escaped safely (including `<script>`-like strings).
- Electron installer, restart, secure IPC, save dialog, token persistence, connection loss; auto-update only if implemented and configured.

### Adversarial security testing — ONLY authorized isolated environment
- Direct API mutation with forged `CompanyId`, `LeadId`, `AssignedToUserId`, role changes, disabled user, stale or revoked token.
- Tenant-crossing FK attempts, IDOR, missing authorization, field overposting and mass assignment.
- Script-looking text in names/comments/export; injection in search; long or malformed inputs; Unicode; rapid requests; concurrency races.
- Verify rate limiting, safe error responses, secret handling and no sensitive data in logs.
- Do NOT attack external infrastructure, live customers or production services, and do not fabricate penetration-test findings.

## 6. TEST EXECUTION PROCESS: PLANNER -> GENERATOR -> HEALER
**Planner:** First inspect source and requirements. Create a comprehensive numbered test-case inventory, expected results, preconditions, fixtures, risks and a traceability matrix. Reproduce the reported status issue first; do not restrict discovery to it. Confirm test environment and browser/Electron GUI capability before marking tests executable.

**Generator:** Implement a minimal, secure, well-structured fix for each verified root cause, with type-safe frontend services/DTOs and backed authorization. Add automated integration/UI regression tests as *support*, not a substitute for real GUI interactions. Preserve existing files and data.

**Healer:** Run the real UI, reproduce original failing steps, verify API and database persistence, retest affected modules, then **reset the isolated fixtures and restart the complete numbered regression suite at Test 1 after every fix**. Track the final uninterrupted run against a specific Git commit/build hash. If testing tools cannot interact with an Electron window, mark that part BLOCKED and provide exact Windows steps rather than claim PASS.

If repeated runs expose flakiness, investigate root cause, logging and deterministic fixture setup; do not remove or weaken failing tests. A testing run is complete only when every required case has evidence (PASS/FAIL/BLOCKED/NOT RUN), no unresolved P0/P1 defects remain, and the user has reviewed any accepted release limitations. Never claim zero bugs or perfect security.

## 7. MINIMUM EVIDENCE / OUTPUTS
Create/update `docs/quality/` with:
- `LEAD_UI_STATUS_AND_ASSIGNEE_AUDIT.md` — root causes with file paths/lines
- `DROPDOWN_INVENTORY.md` — all selectors/popovers and their behaviors
- `TEST_MATRIX_V15.md` — numbered steps, role, input, expected/actual, screenshots, result
- `BUG_REGISTER_V15.md` — severity, reproduce, fix and regression status
- `SECURITY_FINDINGS_V15.md` — authorized scenarios/results
- `GUI_SCREENSHOT_COMPARISONS/` — before/after images and viewport details
- `FINAL_REGRESSION_V15.md` — build/commit ID, uninterrupted run, PASS/FAIL/BLOCKED and remaining issues

In each phase, report source files changed, design decisions, actual commands run, GUI surfaces opened, screenshots, DB/API evidence and what could not be tested.

## 8. EXECUTION INSTRUCTIONS
1. Review all input files, open the source, locate status/assignee code and investigate the two screenshots.
2. Preserve unsaved edits; inspect current Git diff and migrations; avoid destructive changes.
3. Produce brief prioritized findings and implementation plan. **The reported dropdown UI fix and assignment enhancement are approved in principle; do not apply destructive database migrations or expand employee privileges without approval.**
4. Implement status/UI global dropdown fixes and Jira-like assignee using the existing architecture.
5. Run actual GUI tests; verify database, status/assignee sync, permission boundaries.
6. Repeat full regression from Test 1 after each fix, using isolated fixtures.
7. Report evidence-based results and stop if environment or credentials block verification.

**Do not merely run `dotnet test` or `ng test`, paste a SUCCESS message, or take screenshots of a static clone. Open and interact with the real application.**
