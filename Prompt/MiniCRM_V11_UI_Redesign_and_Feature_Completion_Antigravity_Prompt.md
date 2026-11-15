# MINI CRM — V11 UI REDESIGN, REQUIREMENTS COMPLETION & REAL-GUI VERIFICATION

## ROLE
Act as a principal Angular/Electron UI engineer, ASP.NET Core developer, PostgreSQL engineer, multi-tenant security reviewer, accessibility specialist and hands-on QA engineer. Improve the **existing** Mini CRM repository. Do not scaffold a second project or replace working modules wholesale.

## READ THESE FIRST — SOURCE OF TRUTH
1. `.rules/MiniCRM_Antigravity_Rules_V5.md` — original technical/security rules.
2. `Prompt/MiniCRM_Antigravity_God_Prompt_V5.md` — approved functional scope including Kanban, comments and history.
3. `Prompt/MiniCRM_V11_UI_Redesign_and_Feature_Completion_Antigravity_Prompt.md` — this implementation instruction.
4. `docs/ui-references/dashboard-employee.png` — desired Employee dashboard.
5. `docs/ui-references/dashboard-admin.png` — desired Company Admin dashboard.
6. `docs/ui-references/dashboard-platform-owner.png` — desired Platform Owner dashboard.
7. Existing screenshots in `docs/ui-references/` for Kanban, Activity Timeline and Internal Comments.
8. Actual existing source code, routes, components, database migrations, API contracts and tests.

**Priority order when sources conflict:** real authorization/data safety > approved V5 functional requirements > V11 implementation rules > dashboard screenshots' visual style > screenshot sample labels/data. Do not claim functionality solely because it appears in a mockup.

## PRIMARY OBJECTIVE
Faithfully adapt the three dashboard screenshots into a cohesive, polished, production-quality **Windows desktop Angular + Electron CRM** while completing every **approved V1** feature that remains missing, broken or a placeholder. Preserve existing data, working integrations, secure company isolation and the established architecture. Use live API data; never ship hard-coded screenshot statistics, fake status chips, placeholder panels or clickable controls without working actions.

## CRITICAL EXISTING DEFECTS TO RECHECK
- Platform Owner provision-company flow once displayed `Successfully provisioned "undefined"!`.
- A freshly provisioned company administrator could not log in with supplied credentials.
- Company Settings once contained only a Phase 4 placeholder.
- WhatsApp Settings once contained a Phase 8 placeholder.
- Previous testing agents declared production ready despite these failures. **Treat prior PASS reports as unverified until supported by fresh evidence.**
Do not stop at these known defects. Independently discover all other missing or broken workflows.

## UI DIRECTION — APPLY ACROSS ALL THREE ROLES
- Desktop-first Windows-style application window, polished light-neutral background, restrained blue accents, consistent cards, subtle borders/shadows, readable typography, coherent icon system, clear selected-sidebar state.
- Consistent top bar: correct company/platform identity, role indicator, truthful API connectivity, truthful SignalR connectivity, actionable notifications only if implemented, account menu and sign out.
- Responsive at realistic Electron window sizes (e.g. 1280×720, 1440×900, 1600×900, 1920×1080). Support scrolling; no clipped cards, unusable tiny text, overlapping headers or horizontal overflow except intentionally scrollable Kanban.
- Use Angular components and design tokens; avoid repeating dashboard-specific HTML/CSS. Prefer a shared authenticated shell, sidebar, header, KPI card, data table, activity timeline, comment panel, quick action, empty/loading/error state.
- Keyboard accessibility, visible focus indicators, tooltips where necessary, usable forms, appropriate semantic elements and contrast.
- Screenshot text, dates, USD amounts, plans and example names are MOCK DATA only. Never seed them as real customer data or present unimplemented features as live.
- Capture screenshots of your actual implementation at matching desktop viewport sizes and compare them directly with the reference images. Record differences and intentionally approved deviations.

## ROLE 1 — EMPLOYEE DASHBOARD
Visual reference: `dashboard-employee.png`.
- Sidebar: Dashboard, Leads/My Leads, Kanban Board, Activity Timeline, Comments/Notes, WhatsApp Messages (as permitted). Show additional tasks menu only if a task/follow-up feature is separately approved and actually implemented.
- Header: current company, Employee role, connection status, account/logout.
- KPI cards derived from existing V1 data, including authorized leads and statuses. `My Leads` may refer to assigned leads but **do not silently change V1 authorization**: active employees may view/update their own company's permitted leads; lead assignment is a filter/subset, not a blanket security restriction.
- Core panels: assigned/recent leads, compact Kanban preview, latest authorized messages, activity timeline, recent authorized internal comments and useful quick actions. Use real APIs.
- Tasks, follow-up schedules, performance goals, unread-message counters and optional exports require an implementation/permission gap review. If absent from approved V1, propose them as optional V1.1 enhancements; do not fake or silently add them.

## ROLE 2 — COMPANY ADMIN DASHBOARD
Visual reference: `dashboard-admin.png`.
- Sidebar: Dashboard, Leads, Kanban Board, Activity Timeline, Comments/Notes, Employees, Company Settings, WhatsApp Settings, Reports/Export.
- KPI cards for total leads and all six approved statuses: New, Interested, Contacted, Follow-up, Converted, Not Interested.
- Panels: recent company leads, Kanban preview (link to full 6-column board), latest incoming WhatsApp messages, company activities, recent internal lead comments and employee lead-assignment summaries where data supports them.
- Actions: Add Lead, Add Employee, export authorized Excel, open WhatsApp configuration. Every action must have a working route and backend, with role checks.
- Company Settings must be a real, secure, persistent profile/configuration page with proper edit/save/reload permissions. WhatsApp Settings must truthfully show configured accounts and connection state; real Meta connection checks require actual credentials. Do not pretend a Meta integration works if eligibility/credentials are unavailable.

## ROLE 3 — PLATFORM OWNER DASHBOARD
Visual reference: `dashboard-platform-owner.png`.
- Sidebar: Dashboard, Companies, Provisioning, Users/Company Admins, System Health, Integrations, Platform Audit Logs and Settings (only where implemented).
- Metrics from authorized platform-level aggregate APIs: total/active companies, users, provisioning success/failure and integration status. Platform-wide lead COUNT may be permitted as aggregate only; **do not expose raw leads, messages or comments of customer companies by default.**
- Panels: company overview, provisioning actions/status, company-creation trend when real historical data exists, system health and audit trail.
- Fix and verify create-company-and-admin flow from GUI through database persistence and first-admin login. Never show a success notification until the complete transaction succeeds; use the actual returned company name, never `undefined`.
- Screenshots mention plans, Billing, support tickets, SSO integrations and system alerts. These are NOT approved V1 features. Do not implement subscriptions or pretend integrations exist. Omit those widgets, replace them with approved platform data, or propose new features for explicit approval.
- Securely audit platform actions; a Platform Owner must not automatically receive private company customer data access.

## THE SAME DATA, EVERYWHERE
- Leads List, full Kanban, Kanban preview, Lead Detail and Dashboard share **the same PostgreSQL lead records and status enum**.
- All SIX Kanban columns exist even if a dashboard preview shows only four.
- Drag-and-drop updates status through the same authorized lead-status API used by list/detail, with optimistic concurrency, rollback/error feedback and activity logging.
- Lead Detail provides Overview, WhatsApp Messages, Activity History and Internal Comments. Comments are company-private; they are never sent to WhatsApp.
- Live updates through authenticated company-scoped SignalR; refresh server truth after reconnect. Never use an unverified always-green Live Sync indicator.
- Normalize time zones in the UI while persisting UTC. Use server-side pagination, proper data loading, empty states and errors.

## REQUIREMENTS COMPLETION AUDIT — MANDATORY BEFORE REDESIGN
Create `docs/V11_REQUIREMENTS_TRACEABILITY.md` with ONE ROW PER approved V5 V1 requirement and every relevant control:
`Requirement ID | Role | Screen | UI Control/Workflow | Source files | API | DB fields | Status (Implemented/Incomplete/Missing/Broken/Blocked) | Test ID | Evidence`.
Then create `docs/V11_ISSUE_REGISTER.md`, and classify P0/P1/P2/P3 priorities.
Find TODO/FIXME, placeholder copy (including `Phase 4`, `Phase 8`, `will be implemented`), static sample data, fake success messages, no-op handlers, hard-coded API/Sync green badges, broken links, empty buttons and unhandled errors.
Cross-check role-specific routes, authorization, company isolation, comments, history, provisioning, login, user management, export, WhatsApp, SignalR and installed Electron behavior.
**Fix P0/P1 business/security failures before spending effort on visual styling.**

## FEATURE SCOPE CONTROL
- **Required now:** fix broken/missing approved V5 V1 functionality; redesign three role dashboards using real existing functionality; complete remaining approved settings and navigation screens.
- **Propose separately, do not implement without approval:** follow-up task scheduler, reminders/calendar/meetings, sales goal tracking, value/forecast fields, advanced reporting, global support queue, Google/Microsoft SSO, Meta Conversions API, billing, subscriptions, cross-company search of private data, rich-text mentions, attachment comments.
- Where screenshot content is not backed by implemented data, choose a grounded existing widget rather than fake numbers or silently expanding the database.
- For any V1 feature blocked by external Meta eligibility/credentials, provide an honest blocked state, a supported test mock for development, and concrete steps for live validation; never mark actual WhatsApp integration PASS without real verification.

## EXECUTION PLAN — WORK IN APPROVED GATES
### Gate A — Discover & plan (START HERE; NO CODE CHANGES)
1. Inspect the whole existing repository, versions, run scripts, migrations and prior test artifacts.
2. Launch the existing app and gather real screenshots for each role where accounts are safely available; do not claim browser previews verify native Electron behavior.
3. Build requirements traceability + missing-feature matrix, reproducible defects, UX gap review and three-dashboard component mapping.
4. Identify existing functionality to reuse, files to change, migration needs, risks and acceptance tests.
5. Present a prioritized implementation plan split by role and shared modules. **STOP FOR APPROVAL.**

### Gate B — Business-critical repairs (after approval)
Repair provisioning/initial admin login and any P0/P1 failures; verify full GUI flow with two newly created test companies and employee accounts, persist and reopen. Require cross-tenant negative access tests. Fix other discovered release blockers.

### Gate C — Shared design system and dashboards (after approval)
Implement theme/tokens, shell/sidebar/header, common widgets, then Company Admin, Employee and Platform Owner dashboards, each bound to working role-authorized APIs. Update screenshots and compare with visual references.

### Gate D — Complete outstanding V1 features (after approval)
Complete any incomplete Company Settings, WhatsApp account settings, Kanban, comments, activity history, exports, dashboard filters, access checks, real-time notifications and other approved V5 requirements. No placeholder claims of completion.

### Gate E — Full GUI audit and release gate (after approval)
Test with a running browser UI AND the actual packaged Windows Electron application for native behaviors. Test create/read/update/error states, cross-tenant access, concurrency, keyboard access, loading/empty/error states, logout/login, restart, offline/reconnect and exports. Verify backend/DB effects and repeat after fixes. Never declare production ready if critical tests fail or are blocked/not run.

## MANDATORY ACCEPTANCE SCENARIOS
- Platform Owner provisions Company A with Admin, sees correct company name, logs out; new Admin logs in; same for Company B. Each admin manages employees and only its own company.
- User role and company data do not leak via deep links, manipulated IDs, exports, SignalR events, API calls or cached desktop screens.
- Admin edits Company Settings, reloads and sees persisted data; forbidden employee edits are rejected by backend.
- API/SignalR indicators reflect real connectivity, disconnects and recovery.
- All 6 Kanban statuses work; move lead, see List and Dashboard update; history attributes actor/change once; stale move handles conflict.
- Add comment, see author/timestamp and activity timeline; another authorized employee sees update; Company B cannot access it; WhatsApp does not receive the comment.
- New lead and message events appear for the right company; duplicate webhooks do not create duplicate records; live Meta cases marked BLOCKED unless verified against real account.
- Excel export contains only allowed company leads, correct columns and safe cell values; Electron saves file through native flow.
- Admin/Employee/Platform Owner see only suitable sidebar actions, correct empty states and meaningful quick actions.
- Capture side-by-side reference/actual screenshots at 1440×900 and 1920×1080 where supported; inspect clipping, typography, spacing and contrast.
- Actual installer native behaviors tested on Windows, not inferred from Angular browser testing.

## EVIDENCE AND REPORTING
For each test: `Test ID | user/tenant | GUI action | expected | observed | API/DB verification | screenshot/log path | PASS/FAIL/BLOCKED/NOT RUN`.
For each bug: repro steps, root cause, changed files, remediation, GUI retest result, regression scope and any unresolved risk.
Every phase end must report what actually ran, what could not run, what remains incomplete, and ask for approval for the next gate.
No “100% perfect”, “all tests PASS”, “ready for production”, or “matches screenshots exactly” without matching evidence and zero unresolved release blockers. The aim is an evidence-supported release, not an unsupported claim of perfection.

## FIRST RESPONSE REQUIRED
**Do not implement code yet.** Confirm that you read the specified rules, V5 master specification, V11 instructions and all six UI references. Identify the current real running app's state. Produce the full V1 feature completion matrix, known and independently discovered defects, the role-based dashboard UI mapping, proposed reusable components, work plan and test approach. Identify genuine optional features suggested by the images. Then STOP and WAIT FOR APPROVAL for Gate B.
