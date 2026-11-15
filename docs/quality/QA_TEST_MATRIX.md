# QA Test Matrix: Automated and Real-GUI Verification

## 1. Test Suite Overview

| Category | Automated Unit Tests | Automated Integration Tests | Vitest Frontend Specs | Real-GUI Manual / Playwright Specs | Total Test Cases |
|---|---|---|---|---|---|
| Authentication & Session Management | 12 | 4 | 8 | 5 | 29 |
| Tenant Boundary Isolation | 8 | 5 | 4 | 4 | 21 |
| Dashboard Data Fidelity & KPIs | 10 | 3 | 12 | 6 | 31 |
| Leads, Kanban & Activities | 15 | 3 | 10 | 8 | 36 |
| WhatsApp Webhook & Multi-Tenancy | 8 | 2 | 5 | 3 | 18 |
| Announcements & Notification Center | 10 | 4 | 8 | 6 | 28 |
| Per-Company User Limits & Concurrency | 8 | 5 | 6 | 4 | 23 |
| **Total** | **71** | **26** | **53** | **36** | **186** |

---

## 2. Detailed Test Cases

### Suite 1: Authentication & Tenant Isolation
- **TC-AUTH-01:** Login with valid Platform Owner credentials -> Returns 200 OK, JWT contains `IsPlatformOwner=true`, navigates to `/dashboard` (Platform Owner view).
- **TC-AUTH-02:** Login with valid Company Admin credentials -> Returns 200 OK, JWT contains `CompanyId` and `Role=Admin`, navigates to `/dashboard` (Admin view).
- **TC-AUTH-03:** Login with valid Employee credentials -> Returns 200 OK, JWT contains `CompanyId` and `Role=Employee`, navigates to `/dashboard` (Employee view).
- **TC-AUTH-04:** Attempt cross-tenant lead retrieval: Admin A sends `GET /api/v1/leads/{LeadId_CompanyB}` -> Returns 404 Not Found (Global query filter isolates).
- **TC-AUTH-05:** Attempt cross-tenant write: Admin A sends `PATCH /api/v1/leads/{LeadId_CompanyB}` with `CompanyId=CompanyA` -> SaveChanges hook throws `InvalidOperationException`, returns 400/500 error.

### Suite 2: Dashboard Data Contract & UI Integrity
- **TC-DASH-01:** Admin Dashboard KPI counts match real database records -> Verify `totalLeads`, `newCount`, `interestedCount` equal `SELECT COUNT(*) FROM Leads WHERE CompanyId = @id AND Status = @status`.
- **TC-DASH-02:** Admin Dashboard trend percentages -> If comparative baseline is missing, verify trend badge displays `--` or is omitted; no fabricated `+12%` appears.
- **TC-DASH-03:** Employee Dashboard filters -> Verify only leads assigned to the logged-in employee are returned (`assignedOnly=true`).
- **TC-DASH-04:** Platform Owner Dashboard -> Verify KPI counts reflect live counts (`totalCompanies`, `activeCompanies`, `totalUsers`, `activeWhatsAppAccounts`); no hardcoded fallback `?? 7` is visible.
- **TC-DASH-05:** Platform Owner Issues List -> Displays operational telemetry or clean "All systems operational" banner; no synthetic Acme Retail mocks.

### Suite 3: Announcements & Notification Center (V13 Approved)
- **TC-NOTIF-01:** Platform Owner publishes announcement targeted to `Audience=Admin`, `TargetScope=AllCompanies` -> Verifies `UserNotifications` rows created for all active Admins across all companies; Employees receive 0 notifications.
- **TC-NOTIF-02:** Platform Owner publishes announcement targeted to `SelectedCompanies` (Company A only) -> Verify Company A members receive notification; Company B members receive 0 notifications.
- **TC-NOTIF-03:** SignalR real-time broadcast -> Recipient active in browser/Electron receives `NewNotification` event without page reload; Bell badge counter increments by 1.
- **TC-NOTIF-04:** Recipient clicks notification item -> Full announcement modal opens, notification status marks as read (`IsRead=true`), badge counter decrements by 1.
- **TC-NOTIF-05:** Recipient clicks "Mark all as read" -> All notifications for current user updated; badge counter becomes 0.
- **TC-NOTIF-06:** Late-joining member -> User created in targeted company while announcement is unexpired receives `UserNotification` record upon provisioning.
- **TC-NOTIF-07:** Non-Platform Owner attempts `POST /api/v1/platform/announcements` -> Returns 403 Forbidden.

### Suite 4: Per-Company User Limits & Concurrency (V13 Approved)
- **TC-LIMIT-01:** Provision company with `MaxAdmins=1` and `MaxEmployees=2` -> Limits saved in `CompanyUserLimits`.
- **TC-LIMIT-02:** Admin creates 2 employees -> Success. Admin attempts to create 3rd employee -> Returns 400 Bad Request with message explaining seat cap reached.
- **TC-LIMIT-03:** Concurrent employee creation race condition -> Send 2 simultaneous requests to create employee when 1 seat remains -> With `SELECT ... FOR UPDATE` row lock, exactly 1 request succeeds and 1 fails with 400 Bad Request. Total active employees strictly equals `MaxEmployees`.
- **TC-LIMIT-04:** Platform Owner attempts to lower `MaxEmployees` below current active count -> Company has 5 active employees; attempt to set limit to 3 -> Returns 400 Bad Request explaining 5 are active and 2 must be deactivated first.
- **TC-LIMIT-05:** Last active Admin deactivation protection -> Company has 1 active Admin; Admin attempts to deactivate self or another Admin attempts to deactivate the sole admin -> Rejected with 400 Bad Request: "Cannot deactivate the company's only remaining administrator."
- **TC-LIMIT-06:** Zero employees allowed scenario -> Company configured with `MaxEmployees=0` -> Admin creation allowed (`MaxAdmins >= 1`), employee creation immediately blocked.

