# Mini CRM — Requirement Coverage Matrix (V9 Audit)

**Specification Precedence:**
1. `.rules/MiniCRM_Antigravity_Rules_V5.md`
2. `Prompt/MiniCRM_Antigravity_God_Prompt_V5.md`
3. `Prompt/MiniCRM_Antigravity_V9_Real_UI_Full_Audit.md`

| Requirement ID | Module / Feature | Specification | UI Surface / Route | Tested Scenarios | Execution Evidence | Audit Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-ENV-01** | Local Environment & Health | V9 §1 | `http://localhost:5000/health` | SQLite db, port 5000, Angular port 4200, Chrome CDP 9222 | Process & HTTP 200 checks | **PASS** |
| **REQ-AUTH-01** | Platform Owner Login | V5 §A6 | `/login` | `platform.owner@minicrm.local` login, JWT issuance, `/platform` routing | Real GUI click & type | **PASS** |
| **REQ-AUTH-02** | Company Admin Login | V5 §A6 | `/login` | `admin@acme.com`, `admin@beta.com`, `admin@delta.com` logins | Real GUI click & type | **PASS** |
| **REQ-AUTH-03** | Employee Login | V5 §A6 | `/login` | `employee@acme.com` login, role restrictions | Real GUI click & type | **PASS** |
| **REQ-AUTH-04** | Invalid Credentials Rejection | V5 §A6 | `/login` | Bad password rejection, alert banner | Real GUI error banner | **PASS** |
| **REQ-AUTH-05** | Logout & Token Invalidation | V5 §A6 | Top Header | Header Sign Out button, token purge, route guard redirect | Real GUI session clearing | **PASS** |
| **REQ-PROV-01** | Company Provisioning | V5 §A5 | `/platform` | Provision `Delta Logistics` & `Echo Enterprises` (`201 Created`) | Real GUI modal & table | **PASS** |
| **REQ-PROV-02** | Provisioning Feedback (V9 Bug) | V9 §7 | `/platform` | Alert displays `Successfully provisioned "Delta Logistics"!` (no `undefined`) | Real GUI alert text | **PASS** |
| **REQ-PROV-03** | New Admin Post-Logout Auth | V9 §7 | `/login` | Sign out and sign in with newly created `admin@delta.com` / `admin@echo.com` | Real GUI authentication | **PASS** |
| **REQ-PROV-04** | Company Status Lifecycle | V5 §A5 | `/platform` | Suspend & Reactivate company, toggle button update | Real GUI status toggle | **PASS** |
| **REQ-TENANT-01**| Multi-Tenant Scoping | V5 §A5 | Global | Beta Admin sees only Beta leads; Acme sees only Acme leads (0 leaks) | Multi-account GUI audit | **PASS** |
| **REQ-DASH-01** | KPI Metric Cards | V5 §A13 | `/dashboard` | Total leads, conversion rate, unassigned count, inbound messages | Real GUI card values | **PASS** |
| **REQ-DASH-02** | Pipeline Stage Breakdown | V5 §A13 | `/dashboard` | 6 status count cards matching DB queries | Real GUI stage badges | **PASS** |
| **REQ-DASH-03** | Real-Time Sync (SignalR) | V5 §A12 | `/dashboard` | Live team activity updates pushed via WebSocket without reload | Real-time event push | **PASS** |
| **REQ-LEAD-01** | Manual Lead Creation | V5 §A8 | `/leads` | Create `Priya Patel` (`+919876543210`) with Indian phone and notes | Real GUI lead modal | **PASS** |
| **REQ-LEAD-02** | Search by Customer & Phone | V5 §A8 | `/leads` | Filter by text ("Robert") and phone digits ("1110003") | Real GUI reactive filter | **PASS** |
| **REQ-LEAD-03** | Status Filter Dropdown | V5 §A8 | `/leads` | Filter by "Interested" & clear filters | Real GUI dropdown filter | **PASS** |
| **REQ-LEAD-04** | Master Checkbox Select-All | V5 §A8 | `/leads` | Toggle master checkbox selects/unselects all rows | Real GUI table checkboxes | **PASS** |
| **REQ-EXP-01** | ClosedXML Excel Export | V5 §A13 | `/leads` | Export All Leads returns valid 7472 byte `.xlsx` binary | Real network download | **PASS** |
| **REQ-EXP-02** | Formula Injection Sanitization | V5 §A13 | Export Service | Sanitize `=,+,-,@` prefixes in spreadsheet output | 14 automated unit tests | **PASS** |
| **REQ-KAN-01** | 6-Column Pipeline | V5 §A9 | `/kanban` | Columns: New, Interested, Contacted, Follow-up, Converted, Not Interested | Real GUI column cards | **PASS** |
| **REQ-KAN-02** | Card Movement & Concurrency | V5 §A9 | `/kanban` | Move card `NEW` &rarr; `INTERESTED`, optimistic concurrency `v1` &rarr; `v2` | Real GUI drag & PATCH | **PASS** |
| **REQ-DRW-01** | Slide-Over Detail Drawer | V5 §A10 | Drawer | Click card/row opens drawer with Overview, Messages, History, Comments | Real GUI drawer open | **PASS** |
| **REQ-DRW-02** | Internal Comments & XSS Safe | V5 §A10 | Drawer | Post `<script>alert(1)</script><b>Bold</b>`, safe text escaping | Real GUI comment test | **PASS** |
| **REQ-DRW-03** | Chronological Activity Audit | V5 §A10 | Drawer | Timeline records status changes and notes with actor and timestamp | Real GUI timeline audit | **PASS** |
| **REQ-EMP-01** | Employee Roster & Self-Guard | V5 §A5 | `/employees` | List team, show `Current User` on admin (prevent self-lockout) | Real GUI table badge | **PASS** |
| **REQ-EMP-02** | Invite / Add Employee | V5 §A5 | `/employees` | Onboard `Samuel Sales` (`POST 201 Created`) with role enum serialization | Real GUI member modal | **PASS** |
| **REQ-EMP-03** | Employee Suspend / Activate | V5 §A5 | `/employees` | Toggle active status on employee via `PATCH /status` | Real GUI action button | **PASS** |
| **REQ-DESK-01** | Packaged Windows Executable | V5 §A14 | Windows Desktop | Standalone `Mini CRM-Setup-0.1.0.exe` (131 MB) & `Mini CRM.exe` | Windows binary verify | **PASS** |

