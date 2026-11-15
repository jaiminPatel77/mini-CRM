# MINI CRM — V12 STRICT REFERENCE-TO-IMPLEMENTATION UI PARITY

## Your role and mission
You are a senior Angular/Electron UI engineer, visual QA engineer, accessibility reviewer and full-stack engineer working **inside my existing Mini CRM repository**.

This is **not** a request to create another dashboard concept or a fresh project. Your task is to **modify the existing running application so that the Employee, Company Admin, and Platform Owner dashboards look as close as practically possible to my three approved reference screenshots**, while preserving and testing all real workflows. The approved reference images take precedence for dashboard *appearance*; the existing V5 product specification takes precedence for *functionality, authorization and scope*.

Do not report the task complete because the colors or card borders resemble the reference. Require screenshot-based verification against every reference, with evidence and an explicit gap log.

## Inspect these six images before coding

**Approved targets — exact visual direction:**
- `docs/ui-references/dashboard-employee.png`
- `docs/ui-references/dashboard-admin.png`
- `docs/ui-references/dashboard-platform-owner.png`

**Current application's screenshots — identify what is wrong:**
- `docs/ui-references/current-employee.png`
- `docs/ui-references/current-platform-owner.png`
- `docs/ui-references/current-admin.png`

If the current screenshots have not yet been copied into the project, ask me to place or attach them, or capture fresh screenshots from the running application. If any named reference path differs, locate the actual image in the workspace; do not claim you inspected a nonexistent file.

Also read the project's current requirements, rules, and implementation documentation. Inspect the Angular components, styles, routes, services, backend APIs, database models, authorization and real test data before changing anything.

## First, report the concrete UI differences
Produce a per-role **reference-vs-current** comparison with every missing or visually mismatched element. At minimum inspect:

### Shared application shell
- Reference has a polished light-blue/off-white Windows desktop interface, subtle borders and shadows, compact consistent typography, balanced grid and aligned card edges.
- Current layout is too sparse and oversized, with large empty areas and less polished spacing.
- Match reference sidebar width, header alignment, icon treatment, menu spacing, selected-state styling, search, user profile, notification indicator and accurate connection chips.
- Keep the actual Electron window controls functional. Avoid duplicate fake controls.

### Employee dashboard — target
- Six summary tiles: My Leads, New Assigned, Follow-ups Due Today, Contacted, Converted This Month, Unread Messages.
- First content row: Assigned Leads TABLE, miniature My Kanban CARD COLUMNS (not merely status count squares), Today's Follow-ups.
- Second content row: Latest Messages, Activity Timeline, Team Comments/Notes, Goals/Performance, Quick Actions.
- The current employee screenshot lacks several of these panels and uses numeric Kanban tiles instead of the compact lead cards shown in the reference.
- Sidebar should match the employee-specific reference without exposing admin-only menus.

### Company Admin dashboard — target
- Seven summary tiles: Total Leads, New, Interested, Contacted, Follow-up, Converted, Not Interested.
- First content row: Recent Leads, mini Kanban with lead cards, Latest Messages.
- Second content row: Activity Timeline, Team Comments/Notes, Employee Performance, Quick Actions.
- Current screenshot omits much of that second row, uses a simplistic Kanban summary, and is significantly less dense/polished.
- Sidebar should include employees, company settings, WhatsApp settings and export only when authorized.

### Platform Owner dashboard — target
- Top metrics: Total Companies, Active Companies, Total Users, Platform Leads count where authorized/aggregated, Active WhatsApp Accounts, Sync Health, Recent Provisioning, System Alerts.
- Main row: Companies Overview, Provisioning, Tenant Growth.
- Lower row: Integration/WhatsApp Status, Audit/Activity Timeline, Support/Issue Queue (only if approved and implemented), Quick Actions.
- Current screenshot omits the growth chart and most lower-row panels.
- Fix evident data presentation mismatches: the screenshot shows email-looking values under `CODE` and text like `Active` under `USERS`; inspect field mappings and render semantically correct values.
- Do not introduce subscriptions/billing or third-party SSO simply because illustrative reference artwork depicts them.

## Mandatory implementation method

### Step 0 — Baseline, plan, and approval
1. Run the current application and capture new screenshots of all 3 roles at the same viewport used for comparisons.
2. Confirm the exact approved reference files and compare them side-by-side.
3. Inventory all required widgets, current code modules, data sources, missing APIs/entities, and routes.
4. Separate issues into `visual-only`, `existing data/logic defects`, `approved V1 feature incomplete`, and `new feature outside V1`.
5. Present a phase-by-phase design implementation plan, the file list, acceptance criteria and risk list. **STOP and wait for my approval before code edits.**

### Step 1 — Shared design system and application shell
Implement shared design tokens and reusable primitives rather than styling each page independently:
- Font family, font weights, sizes, line height
- Neutral/blue palette, muted labels, semantic status colors
- Background, border, shadow, corner radius and spacing tokens
- Sidebar, header, title section, date selector, KPI card, panel header, list row, data table, compact Kanban card, avatar/initials, badge, buttons, timeline item, comment composer, empty/loading/error states

Use the reference as a faithful layout target. Suggested starting geometry at a 1672x941 viewport: sidebar about 210–220 px; compact header about 55–65 px; panel gutters around 12–20 px; rounded cards about 10–14 px. Measure and refine from actual images rather than treating these numbers as absolute.

### Step 2 — Three role-specific dashboards
Implement in this order: Company Admin, Employee, Platform Owner. Reuse shared components. Match the reference in panel ordering, density, sizing, grid alignment, surface colors, visual hierarchy, nav, icons and interaction states. Do not just attach a static screenshot as the UI. Use accessible real Angular templates, styles and components.

On narrower desktop windows, make dense rows responsive with sensible panel stacking or horizontal Kanban scrolling. Preserve usable layouts at 1366x768, 1600x900, 1672x941, and 1920x1080.

### Step 3 — Real functionality and data integrity
All visible widgets must be connected to authorized API data or explicitly display truthful empty/unavailable states. Never fabricate customer records, growth percentages, deal values, upcoming follow-ups, employee goals, integration health or service statuses.

- All lead statuses MUST use the same canonical backend enum/key mapping. Investigate why the current Leads table sometimes shows `Unknown` even though status counts exist.
- Compute trends only when both current and comparison-period data actually exist. Otherwise omit the arrow/percentage.
- Employee dashboard metrics must be properly user-scoped; company admin metrics company-scoped; platform owner metrics platform-aggregate only where explicitly permitted.
- Use truthful connection status based on real API/SignalR health, not hardcoded `Online`/`Active` text.
- Kanban preview cards must use real leads; clicking a card opens the same lead detail as the Leads table. Full-board drag/drop persists status, records activity, and syncs authorized clients.
- Comments belong to leads, are internal only, and have correct author and timestamp.
- Activity timeline must show real audited operations. Do not fabricate calls or meetings.
- WhatsApp Messages and WhatsApp Settings must not display simulated connectivity as real. A placeholder integration must be called incomplete/blocked, not passed.
- For follow-ups, tasks, goals, issue queue, or other mockup-only features not in approved V1: present a separate proposal. Do NOT silently add schema, business logic or fake widgets. If omitted pending approval, maintain balanced layout using approved existing widgets and report the fidelity difference.
- Show untrusted customer content as escaped text; never interpret message/lead names as HTML. Test XSS-like strings safely.

### Step 4 — Visual parity regression loop (mandatory)
For each role, and for each iteration:
1. Launch the REAL Angular/Electron UI (browser preview may be used for Angular visual work; packaged Windows Electron MUST be tested for native behaviors).
2. Navigate using the actual authenticated role.
3. Capture screenshot of the actual rendered dashboard at the fixed comparison viewport.
4. Place reference and current screenshot side-by-side; use image diff/overlay when possible.
5. Inspect every region: sidebar, header, KPI row, panel arrangement, margins, typography, borders, shadows, empty states and spacing.
6. Record concrete differences and fix the largest deviations first.
7. Repeat until visual acceptance criteria are met or remaining differences are explained and approved.
8. Test both data-populated and empty/loading/error states.

A CSS build and a page loading do NOT count as visual verification.

## UI acceptance criteria
- All three dashboards have the same overall composition and design quality as their reference screenshots, with all approved panels present and in the corresponding order.
- Shared visual components are consistent across the three roles.
- At the agreed viewport, there are no unexplained missing sections, large empty areas, clipped content, unreadable labels or broken responsive layouts.
- Interactive controls are keyboard-accessible and have proper focus, hover, disabled and loading states.
- Sidebars show only authorized role features and navigation works.
- Every displayed metric can be traced to a backend query; nothing implies functionality not implemented.
- Each visible action works through the GUI and persists properly where applicable.
- Compare and provide image evidence for each of the three dashboards before calling it complete.

## Functional, security and UX regression
Do not break or weaken: Platform Owner company provisioning, newly created Admin login, employee management, multi-tenant authorization, leads, statuses, Kanban, comments, activity history, SignalR notifications, Excel exports, WhatsApp webhooks and Electron packaging. Test Company A vs Company B in real workflows. Never mix tenant records. No unauthorized database writes or production changes.

The current screenshots suggest possible non-visual defects (status `Unknown`, wrong column mappings, misleading percentages). Investigate and fix confirmed in-scope bugs. Record anything requiring more substantial backend/schema work for explicit approval.

## Evidence and reporting
Maintain a per-role visual parity checklist and issue tracker. For each iteration, provide:
- Reference screenshot filename
- Actual GUI screenshot filename
- Verified viewport size and environment
- Difference list and changes made
- Real tests executed and outcome (PASS / FAIL / BLOCKED / NOT RUN)
- Known missing features or dependencies
- Files changed and explanation

Never say `pixel-perfect`, `100% complete` or `production-ready` without visual and functional evidence. If a reference contains a feature outside approved V1, note it instead of inventing data or falsely declaring a pass.

## Immediate instruction
FIRST RESPONSE ONLY: inspect and compare the existing three role dashboards with the approved images, produce a concrete discrepancy matrix and an implementation plan, then WAIT for my approval. Do not replace the project, remove working code, or begin redesign before approval.
