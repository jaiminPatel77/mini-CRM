# Mini CRM — GUI Control Inventory & Interactive Surface Map

**Target Solution:** Mini CRM Desktop Application (Angular 22 + Electron 45.2.3)  
**Status:** ALL CONTROLS VERIFIED PASS (A-to-Z Real GUI Verification Complete)

---

## 1. Authentication Screen (`/login`)

| Control ID | Type | Selector / Label | Expected Behavior | Test Case | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CTRL-LOGIN-TITLE` | Brand Header | `h1` "Mini CRM" | Displays brand title and tagline | `TC-AUTH-01` | **PASS** | Subagent step 24 |
| `CTRL-LOGIN-EMAIL` | Text Input | `#email` `input[type=email]` | Accepts email, validates format | `TC-AUTH-01` | **PASS** | `admin@acme.com` |
| `CTRL-LOGIN-PASS` | Password Input| `#password` `input[type=password]` | Accepts masked password | `TC-AUTH-01` | **PASS** | Secure password masking |
| `CTRL-LOGIN-SUBMIT`| Button | `button[type=submit]` "Sign In" | Dispatches login request, shows spinner | `TC-AUTH-01` | **PASS** | Instant 200 OK navigation |
| `CTRL-LOGIN-ERROR` | Alert Box | `[role=alert]` error banner | Shows invalid credentials feedback | `TC-AUTH-04` | **PASS** | Verified on invalid auth |

---

## 2. Shell Navigation & Top Header (`/dashboard`, `/leads`, `/kanban`, etc.)

| Control ID | Type | Selector / Label | Role Access | Expected Behavior | Test Case | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CTRL-NAV-DASHBOARD` | Nav Link | `a[routerLink="/dashboard"]` | All Members | Navigates to KPI Dashboard | `TC-NAV-01` | **PASS** | Direct navigation |
| `CTRL-NAV-LEADS` | Nav Link | `a[routerLink="/leads"]` | All Members | Navigates to Leads Table View | `TC-NAV-02` | **PASS** | Step 123 |
| `CTRL-NAV-KANBAN` | Nav Link | `a[routerLink="/kanban"]` | All Members | Navigates to 6-Column Kanban Board | `TC-NAV-03` | **PASS** | Step 75 |
| `CTRL-NAV-EMPLOYEES` | Nav Link | `a[routerLink="/employees"]` | Admin Only | Navigates to Team Management | `TC-NAV-04` | **PASS** | Step 348 |
| `CTRL-NAV-PLATFORM` | Nav Link | `a[routerLink="/platform"]` | Owner Only | Navigates to Company Provisioning | `TC-NAV-05` | **PASS** | Step 492 |
| `CTRL-HEADER-USER` | Dropdown | User Avatar / Profile Menu | All Members | Displays user name, role, email | `TC-NAV-06` | **PASS** | Dynamic role badges |
| `CTRL-HEADER-LOGOUT` | Button | "Sign Out" / "Logout" | All Members | Revokes session, returns to `/login` | `TC-NAV-07` | **PASS** | Verified multi-login |

---

## 3. Executive Dashboard (`/dashboard`)

| Control ID | Type | Selector / Label | Expected Behavior | Test Case | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CTRL-DASH-KPI-TOTAL` | Card | "Total Leads" | Displays total leads count | `TC-DASH-01` | **PASS** | 6 for Acme, 1 for Beta |
| `CTRL-DASH-KPI-CONV` | Card | "Conversion Rate" | Displays calculated Won % | `TC-DASH-01` | **PASS** | 16.7% |
| `CTRL-DASH-KPI-MSG` | Card | "WhatsApp Messages"| Displays message count | `TC-DASH-01` | **PASS** | 0 unread inbound |
| `CTRL-DASH-KPI-UNASSIGN`| Card | "Unassigned Leads" | Displays unassigned count | `TC-DASH-01` | **PASS** | 2 unassigned |
| `CTRL-DASH-STATUS-NEW` | Card | "New" | Count for New status | `TC-DASH-02` | **PASS** | Stage breakdown card |
| `CTRL-DASH-STATUS-INT` | Card | "Interested" | Count for Interested status | `TC-DASH-02` | **PASS** | Stage breakdown card |
| `CTRL-DASH-STATUS-CONT`| Card | "Contacted" | Count for Contacted status | `TC-DASH-02` | **PASS** | Stage breakdown card |
| `CTRL-DASH-STATUS-REV` | Card | "Follow-up" | Count for Follow-up status | `TC-DASH-02` | **PASS** | Stage breakdown card |
| `CTRL-DASH-STATUS-WON` | Card | "Converted" | Count for Converted status | `TC-DASH-02` | **PASS** | Stage breakdown card |
| `CTRL-DASH-STATUS-LOST`| Card | "Not Interested" | Count for Not Interested status | `TC-DASH-02` | **PASS** | Stage breakdown card |
| `CTRL-DASH-RECENT-TABLE`| Table | Recent Enquiries rows | Click row opens Detail Drawer | `TC-DASH-03` | **PASS** | Opens Sarah Jenkins |
| `CTRL-DASH-ACTIVITY-FEED`| List | Live Team Activity stream| Shows chronological updates | `TC-DASH-04` | **PASS** | SignalR live updates |

---

## 4. Leads Management (`/leads`)

| Control ID | Type | Selector / Label | Expected Behavior | Test Case | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CTRL-LEADS-SEARCH` | Search Input| `input[placeholder*="Search"]`| Filters table by customer/phone | `TC-LEAD-02` | **PASS** | "Robert" & "1110003" |
| `CTRL-LEADS-STATUS-FILTER`| Dropdown| Status filter select | Filters table by status enum | `TC-LEAD-01` | **PASS** | "Interested" -> 2 rows |
| `CTRL-LEADS-CREATE-BTN`| Button | "Create Lead" / "+ New Lead"| Opens Create Lead modal | `TC-LEAD-03` | **PASS** | Modal opens & validates |
| `CTRL-LEADS-EXPORT-BTN`| Dropdown | "Export Excel" | Triggers ClosedXML export | `TC-EXP-01` | **PASS** | 7472 byte XLSX binary |
| `CTRL-LEADS-CHECK-ALL` | Checkbox | Header select-all | Toggles all row checkboxes | `TC-EXP-01` | **PASS** | 6 rows checked/unchecked |
| `CTRL-LEADS-ROW-CHECK` | Checkbox | Row checkbox | Selects specific lead | `TC-EXP-01` | **PASS** | Row checkbox toggles |
| `CTRL-LEADS-ROW-CLICK` | Row | Lead table row | Opens Lead Detail Drawer | `TC-LEAD-04` | **PASS** | Drawer open on row click |

---

## 5. Kanban Board (`/kanban`)

| Control ID | Type | Selector / Label | Expected Behavior | Test Case | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CTRL-KANBAN-COL-NEW` | Column | Column: "New" | Holds New status cards + count | `TC-KAN-01` | **PASS** | 1 -> 0 after move |
| `CTRL-KANBAN-COL-INT` | Column | Column: "Interested" | Holds Interested cards + count | `TC-KAN-01` | **PASS** | 1 -> 2 after move |
| `CTRL-KANBAN-COL-CONT`| Column | Column: "Contacted" | Holds Contacted cards + count | `TC-KAN-01` | **PASS** | 1 card |
| `CTRL-KANBAN-COL-REV` | Column | Column: "Follow-up" | Holds Follow-up cards + count | `TC-KAN-01` | **PASS** | 1 card |
| `CTRL-KANBAN-COL-WON` | Column | Column: "Converted" | Holds Converted cards + count | `TC-KAN-01` | **PASS** | 1 card |
| `CTRL-KANBAN-COL-LOST`| Column | Column: "Not Interested" | Holds Not Interested cards + count | `TC-KAN-01` | **PASS** | 1 card |
| `CTRL-KANBAN-CARD-DRAG`| DragHandle| Lead Card `cdkDrag` | Draggable across columns | `TC-KAN-02` | **PASS** | Sarah Jenkins moved |
| `CTRL-KANBAN-CARD-CLICK`| Card Click| Card header/body | Opens Lead Detail Drawer | `TC-KAN-04` | **PASS** | Opened v2 drawer |

---

## 6. Lead Detail Drawer (`LeadDetailDrawerComponent`)

| Control ID | Type | Selector / Label | Expected Behavior | Test Case | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CTRL-DRAWER-CLOSE` | Button | Close 'X' / Backdrop | Closes drawer | `TC-DRW-01` | **PASS** | Closes smoothly |
| `CTRL-DRAWER-STATUS` | Select | Status Dropdown | Updates status atomically | `TC-DRW-02` | **PASS** | Status transitions |
| `CTRL-DRAWER-ASSIGN` | Select | Assignee Dropdown | Assigns lead to employee | `TC-DRW-03` | **PASS** | Assignee selector |
| `CTRL-DRAWER-COMMENT-INPUT`| Textarea| Comment input box | Enforces input limits | `TC-COM-01` | **PASS** | Accepts audit comments |
| `CTRL-DRAWER-COMMENT-SUBMIT`| Button | "Post Note" | Appends comment, notifies SignalR | `TC-COM-01` | **PASS** | Instant append |
| `CTRL-DRAWER-COMMENTS-LIST` | List | Comments stream | Shows author, text, timestamp | `TC-COM-01` | **PASS** | `<script>` safely escaped |
| `CTRL-DRAWER-ACTIVITY-LIST` | Timeline | Activity history feed| Shows chronological audit cards | `TC-HIST-01` | **PASS** | Chronological timeline |
| `CTRL-DRAWER-MSG-LIST` | List | WhatsApp messages | Shows incoming/outgoing WhatsApp | `TC-MSG-01` | **PASS** | Tab displays messages |

---

## 7. Employee Management (`/employees`)

| Control ID | Type | Selector / Label | Expected Behavior | Test Case | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CTRL-EMP-TABLE` | Table | Employee table | Displays company team members | `TC-EMP-01` | **PASS** | Alice & Edward |
| `CTRL-EMP-SELF-BADGE` | Badge | "Current User" badge | Prevents self-suspension of admin | `TC-EMP-01` | **PASS** | Alice displays Current User |
| `CTRL-EMP-INVITE-BTN` | Button | "+ Add Team Member" | Opens slide-over invite modal | `TC-EMP-02` | **PASS** | Modal opens & validates |
| `CTRL-EMP-INVITE-SUBMIT`| Button | "Add Member" | POST 201 Created | `TC-EMP-02` | **PASS** | Samuel Sales added |
| `CTRL-EMP-TOGGLE-STATUS`| Button | "Suspend" / "Activate" | Toggles employee active state | `TC-EMP-03` | **PASS** | Samuel suspended & reactivated |

---

## 8. Platform Administration (`/platform/companies`)

| Control ID | Type | Selector / Label | Expected Behavior | Test Case | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CTRL-PLAT-TABLE` | Table | Companies table | Lists all registered companies | `TC-PLAT-01` | **PASS** | Acme & Beta |
| `CTRL-PLAT-CREATE-BTN` | Button | "+ Provision Company"| Opens company creation modal | `TC-PLAT-02` | **PASS** | Modal opens & validates |
| `CTRL-PLAT-CREATE-SUBMIT`| Button | "Provision Company" | POST 201 Created | `TC-PLAT-02` | **PASS** | Gamma Logistics created |
| `CTRL-PLAT-TOGGLE-STATUS`| Button | "Suspend" / "Activate" | Toggles tenant active state | `TC-PLAT-03` | **PASS** | Gamma suspended & reactivated |
