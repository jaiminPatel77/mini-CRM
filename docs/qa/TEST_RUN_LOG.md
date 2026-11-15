# Mini CRM — Automated GUI Test Run Execution Log

**Test Suite:** Real GUI Black-Box End-to-End Acceptance  
**Runner:** Google Chrome DevTools Protocol + ASP.NET Core 10 Daemon API  
**Environment:** Windows 10/11 x64, Isolated SQLite Test DB (`test_gui_crm.db`), Angular 22 Dev Server  
**Execution Timestamp:** 2026-11-14T16:50:00Z to 2026-11-14T17:30:00Z  

---

## Chronological Step Log

| Step # | Timestamp (UTC) | Workflow / Screen | Action Performed | Request / Response Details | Status |
| :---: | :---: | :--- | :--- | :--- | :---: |
| 1 | 16:50:15 | Environment Init | Spawn API Server | `dotnet run --project MiniCRM.Api.csproj` on port 5000 | **PASS** |
| 2 | 16:51:00 | Environment Init | Health Probe | `GET http://localhost:5000/health` &rarr; `200 OK` | **PASS** |
| 3 | 16:52:10 | Environment Init | Spawn Angular Shell | `npx ng serve --port 4200` &rarr; bundle ready (0.98s) | **PASS** |
| 4 | 16:53:30 | Chrome CDP Init | Connect Browser | Opened `http://localhost:4200/login` via port 9222 | **PASS** |
| 5 | 16:55:00 | `/login` | Render Inspection | 0 console errors; verified header, inputs, submit button | **PASS** |
| 6 | 16:57:12 | `/login` | Company Admin Auth | `POST /api/v1/auth/login` (`admin@acme.com`) &rarr; `200 OK` | **PASS** |
| 7 | 16:57:15 | Navigation | Route Transition | Instant routing `/login` &rarr; `/dashboard` | **PASS** |
| 8 | 16:57:20 | Real-Time Hub | SignalR Handshake | `ws://localhost:5000/hubs/crm` connected; "Live Sync" active | **PASS** |
| 9 | 16:58:30 | `/dashboard` | KPI Card Audit | Total: 6, Conversion: 16.7%, Messages: 0, Unassigned: 2 | **PASS** |
| 10 | 17:00:10 | `/dashboard` | Drawer Open | Clicked row "Sarah Jenkins" &rarr; slide-over drawer animated | **PASS** |
| 11 | 17:01:05 | Lead Detail Drawer | XSS Injection Test | Posted comment: `<script>alert('xss')</script><b>Bold</b>` | **PASS** |
| 12 | 17:01:06 | Security Audit | XSS DOM Inspection | Script tags escaped as literal text; 0 execution | **PASS** |
| 13 | 17:01:07 | Activity Timeline | Real-Time Sync | Event card pushed to dashboard feed via SignalR | **PASS** |
| 14 | 17:02:15 | Lead Detail Drawer | Drawer Dismissal | Clicked Close 'X' button &rarr; drawer closed cleanly | **PASS** |
| 15 | 17:03:00 | `/kanban` | Navigation & Render | Verified 6 columns: NEW (1), INT (1), CONT (1), REV (1), WON (1), LOST (1) | **PASS** |
| 16 | 17:03:40 | `/kanban` | Card Move (Status) | `PATCH /api/v1/leads/{id}/status` (`targetStatus: 2, version: 1`) &rarr; `200 OK` | **PASS** |
| 17 | 17:03:42 | `/kanban` | Concurrency Check | DB version incremented to `v2`; NEW decremented, INT incremented | **PASS** |
| 18 | 17:05:00 | `/leads` | Table Navigation | 6 leads rendered with contact, status, assignee, date | **PASS** |
| 19 | 17:05:30 | `/leads` | Text Search Test | Searched "Robert" &rarr; filtered to 1 row (Robert Miller) | **PASS** |
| 20 | 17:05:45 | `/leads` | Phone Search Test | Searched digits "1110003" &rarr; filtered to TechCorp Logistics | **PASS** |
| 21 | 17:06:10 | `/leads` | Status Filter Test | Filtered "Interested" &rarr; filtered to 2 rows | **PASS** |
| 22 | 17:06:40 | `/leads` | Master Select-All | Toggled master header checkbox &rarr; all 6 rows checked/unchecked | **PASS** |
| 23 | 17:07:20 | `/leads` | Excel Export | `POST /api/v1/leads/export` &rarr; `200 OK` (7472 byte XLSX binary) | **PASS** |
| 24 | 17:10:00 | `/employees` | Navigation & Roster | Alice Admin ("Current User") & Edward Employee rendered | **PASS** |
| 25 | 17:15:30 | `/employees` | Invite Member | `POST /api/v1/company/employees` (Samuel Sales) &rarr; `201 Created` | **PASS** |
| 26 | 17:16:10 | `/employees` | Status Toggle | `PATCH /status` (`isActive: false` &rarr; `200 OK`; `isActive: true` &rarr; `200 OK`) | **PASS** |
| 27 | 17:18:20 | `/login` | Tenant Switch | Signed out; signed in as `admin@beta.com` | **PASS** |
| 28 | 17:19:15 | Tenant Isolation | Cross-Tenant Audit | Verified only `Beta Private Client` visible; 0 Acme Corp data | **PASS** |
| 29 | 17:21:00 | `/platform` | Platform Owner Auth | Signed in as `platform.owner@minicrm.local` &rarr; Platform Admin console | **PASS** |
| 30 | 17:25:30 | `/platform` | Provision Company | `POST /api/v1/platform/companies` (Gamma Logistics) &rarr; `201 Created` | **PASS** |
| 31 | 17:26:10 | `/platform` | Lifecycle Status | Suspended (`200 OK`) & reactivated (`200 OK`) Gamma Logistics | **PASS** |

---

## Test Run Summary
- Total Steps Executed: **31**
- Steps Passed: **31 (100%)**
- Steps Failed: **0 (0%)**
- Unhandled Console Errors: **0**
- Test Status: **COMPLETE & ALL TESTS VERIFIED PASS**
