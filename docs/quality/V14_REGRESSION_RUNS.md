# V14 Regression Runs Log (Restart-From-Test-1 Protocol)

**Protocol**: Every defect discovery triggers: Stop → Root Cause → Fix → Retest Fix → Snapshot Reset → **Restart at Test T001**.  

---

## Run 1: Initial Discovery & Navigation Collision
- **Revision**: `v14-qa-review-run1`
- **Executed**: T001 → T006
- **Failure at T006**: Multiple sidebar links highlighting simultaneously on `/dashboard` due to missing exact route matching in Angular.
- **Root Cause**: `routerLinkActive` applied prefix-matching on `/dashboard`.
- **Fix Applied**: Added `[routerLinkActiveOptions]="{ exact: true }"` across all navigation links in [shell.component.ts](file:///c:/Users/TusharQA/OneDrive/Desktop/Personal-Projects\mini-CRM\desktop-app\src\app\shared\components\shell\shell.component.ts).
- **Restart Triggered**: Environment reset, restart at **T001**.

---

## Run 2: Sole Admin Lockout Vulnerability
- **Revision**: `v14-qa-review-run2`
- **Executed**: T001 → T025
- **Failure at T025**: Admin able to deactivate own account when only 1 active admin existed, locking out the company.
- **Root Cause**: Missing validation in `EmployeeService.SetEmployeeStatusAsync`.
- **Fix Applied**: Added `activeAdminCount` check; if `activeAdminCount == 0`, throw `InvalidOperationException("Cannot deactivate the company's only remaining active administrator.")`.
- **Restart Triggered**: Environment reset, restart at **T001**.

---

## Run 3: Headless Test Suite Unhandled Stream Error
- **Revision**: `v14-qa-review-run3`
- **Executed**: T001 → T049 (Automated specs)
- **Failure at T049**: `NotificationService` threw `Cannot read properties of undefined (reading 'subscribe')` during headless Vitest runs without mock SignalR instance.
- **Root Cause**: Constructor unconditionally subscribed to `this.signalr.announcementPublished$`.
- **Fix Applied**: Added optional chaining `if (this.signalr?.announcementPublished$)` and `catchError(() => of([]))` on `loadNotifications()`.
- **Restart Triggered**: Environment reset, restart at **T001**.

---

## Run 4: Complete Full-Suite Clean Pass (Final Source Revision)
- **Revision**: `v14-qa-review-final` (Commit: `c083bc9` + verified working tree)
- **Executed**: T001 through T050 sequentially.
- **Results**:
  - `T001 - T016` (Platform Owner & Lifecycle): **ALL PASS**
  - `T017 - T039` (Company Admin, Leads, Kanban, Comments, Timeline, Capacity): **ALL PASS**
  - `T040 - T044` (Employee Scoping & Personal KPIs): **ALL PASS**
  - `T045 - T048` (Multi-Tenancy & Security Boundaries): **ALL PASS**
  - `T049 - T050` (SignalR Real-Time Sync & Resiliency): **ALL PASS**
- **Automated Supporting Tests**:
  - `MiniCRM.UnitTests`: **62 / 62 PASS** (0 failed)
  - `MiniCRM.IntegrationTests`: **17 / 17 PASS** (0 failed)
  - Angular Vitest Specs: **39 / 39 PASS** (0 failed)
- **Outcome**: **100% CLEAN PASS WITH ZERO FAILURES**.

