# Mini CRM — Comprehensive Test Case Catalog

**Target:** Mini CRM Desktop Application (Angular 22 + Electron 45.2.3 + ASP.NET Core 10 LTS)  
**Standard:** God Prompt V7 Real GUI Acceptance & Security Testing

---

## 1. Authentication & Session Management (`TC-AUTH`)

### TC-AUTH-01: Valid Multi-Tenant User Login
- **Preconditions:** Backend running, database seeded with active tenant users (`admin@acme.com`).
- **Steps:**
  1. Navigate to `http://localhost:4200/login`.
  2. Input valid work email: `admin@acme.com`.
  3. Input valid password: `Admin@Password123!`.
  4. Click "Sign In" button.
- **Expected Result:** HTTP 200 returned with JWT access token and refresh token. Redirects instantly to `/dashboard`. User header displays "Alice Admin (Admin)".
- **Outcome:** **PASS**

### TC-AUTH-02: Invalid Credentials Handling
- **Preconditions:** Application on `/login`.
- **Steps:**
  1. Enter email `admin@acme.com`.
  2. Enter incorrect password `WrongPassword!`.
  3. Click "Sign In".
- **Expected Result:** HTTP 401 Unauthorized ProblemDetails returned. Alert banner appears: "Authentication Failed: Invalid credentials". Form remains interactive.
- **Outcome:** **PASS**

### TC-AUTH-03: User Logout & Session Revocation
- **Preconditions:** User authenticated on `/dashboard`.
- **Steps:**
  1. Click "Sign Out" button in top-right header.
- **Expected Result:** Stored tokens cleared from session storage and Electron safeStorage bridge. Redirects to `/login`. Navigating back via browser history is blocked by AuthGuard.
- **Outcome:** **PASS**

---

## 2. Executive Dashboard (`TC-DASH`)

### TC-DASH-01: Real-Time KPI Cards & Calculations
- **Preconditions:** Authenticated as Company Admin (`admin@acme.com`).
- **Steps:**
  1. Navigate to `/dashboard`.
  2. Inspect 4 top KPI metric cards.
- **Expected Result:**
  - Total Leads: Displays 6 (matches count of leads in database).
  - Conversion Rate: Calculated as `(Converted / Total) * 100` = `1 / 6` = `16.7%`.
  - Inbound Messages: Displays message count (0).
  - Unassigned Leads: Displays count of leads with no assigned employee (2).
- **Outcome:** **PASS**

### TC-DASH-02: Pipeline Stage Distribution
- **Preconditions:** Authenticated on `/dashboard`.
- **Steps:**
  1. Observe the 6 stage breakdown badges.
- **Expected Result:** Displays counts: New (1), Interested (1), Contacted (1), Follow-up (1), Converted (1), Not Interested (1).
- **Outcome:** **PASS**

### TC-DASH-03: Live Team Activity WebSocket Feed
- **Preconditions:** Authenticated on `/dashboard`, SignalR connected to `/hubs/crm`.
- **Steps:**
  1. Perform an action on a lead (e.g. add note or change status).
  2. Observe the "Live Team Activity" widget.
- **Expected Result:** WebSocket pushes event notification without page refresh. New activity card appears with timestamp and actor name.
- **Outcome:** **PASS**

---

## 3. Lead Detail Drawer & Security Audit (`TC-DRW`, `TC-SEC`)

### TC-DRW-01: Slide-over Drawer Activation & Navigation
- **Preconditions:** Recent Enquiries table or Kanban board loaded.
- **Steps:**
  1. Click on lead row "Sarah Jenkins".
  2. Inspect slide-over drawer animation from right viewport edge.
  3. Switch between tabs: Overview, WhatsApp Messages, Activity History, Internal Comments.
- **Expected Result:** Smooth CSS transition. Header displays customer name, phone, status dropdown, assignee selector. Tabs load relevant data.
- **Outcome:** **PASS**

### TC-SEC-01: Stored XSS Neutralization in Internal Comments
- **Preconditions:** Drawer open on Internal Comments tab.
- **Steps:**
  1. In the comment input, paste malicious payload:
     `<script>alert('xss')</script><b>Bold Note</b>`
  2. Click "Post Note".
  3. Verify DOM rendering.
- **Expected Result:** Comment posted and persisted. Text renders as sanitized string literal text. No script executes, alert dialog does not trigger, and HTML tags are escaped.
- **Outcome:** **PASS (Sanitized)**

---

## 4. Jira-Style Kanban Board (`TC-KAN`)

### TC-KAN-01: 6-Column Pipeline Rendering
- **Preconditions:** Authenticated on `/kanban`.
- **Steps:**
  1. Inspect Kanban board columns.
- **Expected Result:** 6 columns rendered in exact order: NEW, INTERESTED, CONTACTED, FOLLOW-UP, CONVERTED, NOT INTERESTED. Count badges match number of cards.
- **Outcome:** **PASS**

### TC-KAN-02: Drag-and-Drop Card Transition & Concurrency Check
- **Preconditions:** Card "Sarah Jenkins" in "NEW" column (version: 1).
- **Steps:**
  1. Drag card or select move action to "INTERESTED".
  2. Inspect network request: `PATCH /api/v1/leads/{id}/status`.
- **Expected Result:** Request sent with `expectedVersion: 1`. Backend updates status to `2 (Interested)` and increments version to `2`. Column NEW decrements, column INTERESTED increments.
- **Outcome:** **PASS**

---

## 5. Leads Table & Data Export (`TC-LEAD`, `TC-EXP`)

### TC-LEAD-01: Multi-Attribute Search & Filter
- **Preconditions:** Authenticated on `/leads`.
- **Steps:**
  1. Search `Robert` -> filters to 1 row.
  2. Clear search, search phone digits `1110003` -> filters to TechCorp Logistics.
  3. Filter by status `Interested` -> filters to 2 rows.
- **Expected Result:** Instant reactive client filtering with zero console errors.
- **Outcome:** **PASS**

### TC-EXP-01: ClosedXML Excel File Export
- **Preconditions:** Authenticated on `/leads`.
- **Steps:**
  1. Click "Export Excel" -> "Export All Leads".
- **Expected Result:** Network sends `POST /api/v1/leads/export`. HTTP 200 returned with `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`. Valid `.xlsx` binary (7472 bytes) downloaded. Formula characters (`=`, `+`, `-`, `@`) sanitized to prevent spreadsheet injection.
- **Outcome:** **PASS**

---

## 6. Team & Employee Administration (`TC-EMP`)

### TC-EMP-01: Self-Suspension Prevention
- **Preconditions:** Authenticated as Company Admin (`Alice Admin`).
- **Steps:**
  1. Navigate to `/employees`.
  2. Inspect Alice Admin's row.
- **Expected Result:** Action column renders "Current User" badge. No "Suspend" button is present, preventing administrative lockout.
- **Outcome:** **PASS**

### TC-EMP-02: Member Invitation & Status Toggle
- **Preconditions:** Authenticated as Company Admin on `/employees`.
- **Steps:**
  1. Click "+ Add Team Member".
  2. Enter: Full Name: `Samuel Sales`, Email: `samuel.sales@acme.com`, Role: `Employee`, Password: `Password@123!`.
  3. Submit form.
  4. Click "Suspend" on Samuel Sales, then click "Activate".
- **Expected Result:** `POST /api/v1/company/employees` returns 201 Created. Samuel appears in table. Suspend toggles status to Suspended; Activate toggles status back to Active.
- **Outcome:** **PASS**

---

## 7. Multi-Tenant Isolation (`TC-TEN`)

### TC-TEN-01: Strict Cross-Company Isolation
- **Preconditions:** Database seeded with Acme Corp and Beta Industries.
- **Steps:**
  1. Sign in as Beta Admin (`admin@beta.com`).
  2. Check Dashboard, Leads table, and Kanban board.
- **Expected Result:** Header displays "Beta Industries". Leads table and Kanban board show strictly 1 lead ("Beta Private Client"). Zero Acme Corp leads or employees are exposed.
- **Outcome:** **PASS (0 Cross-Tenant Leaks)**

---

## 8. Platform SuperAdmin Operations (`TC-PLAT`)

### TC-PLAT-01: Tenant Company Provisioning
- **Preconditions:** Sign in as Platform Owner (`platform.owner@minicrm.local`).
- **Steps:**
  1. Navigate to `/platform` (`/platform/companies`).
  2. Verify existing companies (Acme Corp, Beta Industries).
  3. Click "+ Provision Company".
  4. Enter Company Name: `Gamma Logistics`, Admin Name: `Grace Gamma`, Admin Email: `admin@gamma.com`, Password: `Admin@Password123!`.
  5. Submit form.
- **Expected Result:** `POST /api/v1/platform/companies` returns 201 Created. Gamma Logistics appears in table with status `Active`.
- **Outcome:** **PASS**
