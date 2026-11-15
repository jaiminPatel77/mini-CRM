# Mini CRM — Regression Test Results (V9 Audit)

**Audit Execution Date:** November 15, 2026  
**Auditor:** Lead SDET & QA Architect  
**Precedence:** God Prompt V7 & V9 Full-System Audit Protocols  

---

## 1. Targeted Regression on Known V9 Defects

### Defect 1: Provisioning Alert Name Resolution (`Successfully provisioned "undefined"!`)
- **Initial Observation:** In earlier versions, provisioning a company produced the toast alert `Successfully provisioned "undefined"!`.
- **Root Cause:** Backend returned JSON `{ companyId, companyName, ... }`. Frontend service lacked explicit mapping of `companyName` to `name`, leaving `created.name` undefined.
- **Fix Applied:** In [platform.service.ts](file:///desktop-app/src/app/core/services/platform.service.ts), mapped `name: res.companyName || request.name`.
- **Regression Verification:**
  - Provisioned Company 1: `Delta Logistics` &rarr; Alert text: `Successfully provisioned "Delta Logistics"!`.
  - Provisioned Company 2: `Echo Enterprises` &rarr; Alert text: `Successfully provisioned "Echo Enterprises"!`.
- **Verdict:** **VERIFIED PASS**

### Defect 2: Newly Provisioned Admin Post-Logout Authentication Failure
- **Initial Observation:** Newly provisioned company administrator credentials returned `Invalid email or password` when attempting to log in after session termination.
- **Root Cause:** In [CompanyService.cs](file:///backend/src/MiniCRM.Infrastructure/Services/CompanyService.cs), if an admin user already existed, the password hash was not refreshed. In [auth.service.ts](file:///desktop-app/src/app/core/services/auth.service.ts), `isCompanyAdmin` required string match against `CompanyAdmin`.
- **Fix Applied:** Ensured `CompanyService.cs` updates password hash and marks user active during provisioning. Normalized role checks in `auth.service.ts`.
- **Regression Verification:**
  - Signed in as `admin@delta.com` with `Delta@Password123!` &rarr; `200 OK`, navigated to `/dashboard`, displayed `Delta Logistics`.
  - Signed in as `admin@echo.com` with `Echo@Password123!` &rarr; `200 OK`, navigated to `/dashboard`, displayed `Echo Enterprises`.
- **Verdict:** **VERIFIED PASS**

---

## 2. Full-System Regression Matrix Across Modules

| Suite / Flow | Initial State | Mutation / Action | Post-Condition Verification | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Auth & Routing** | `/login` unauthenticated | Sign in as `admin@acme.com` | `/dashboard` loads, JWT stored in memory | **PASS** |
| **SignalR Sync** | WebSocket connected | Status updated on lead | Live Activity feed receives event instantly | **PASS** |
| **Drawer XSS** | Comments tab open | Post `<script>alert('xss')</script>` | Sanitized as string literal text in DOM | **PASS** |
| **Kanban Concurrency** | Card at `v1` | Moved card from New &rarr; Interested | Version bumped to `v2`, 0 optimistic lock error | **PASS** |
| **Search & Filter** | 6 leads in table | Type `Robert` | Table filters to 1 row, clear restores 6 | **PASS** |
| **ClosedXML Export**| Table view | Click Export Excel | 7472 byte valid `.xlsx` downloaded | **PASS** |
| **Employee Admin** | Alice & Edward | Add `Samuel Sales` | `POST 201 Created`, status toggle works | **PASS** |
| **Multi-Tenancy** | Logged in as Beta Admin | Query `/leads` & `/kanban` | Zero Acme leads exposed (100% isolated) | **PASS** |
| **Platform Console** | Platform Owner session | Provision `Delta` & `Echo` | Both companies appear in table with status | **PASS** |

---

## 3. Regression Verdict
Zero regressions detected. All fixes remain stable and fully functional across subsequent user flows and tenant contexts.

---

## 4. V10 Deep Worst-Case & Edge-Case Audit Suite

| Suite / Scenario | Input / Attack Vector | System Defense / Handling | Result |
| :--- | :--- | :--- | :---: |
| **Auth: SQL Injection** | `' OR '1'='1` in email & password | Parameterized query rejected with 401 Unauthorized, 0 exceptions | **PASS (Safe)** |
| **Auth: Malformed Inputs** | `notanemail`, `short` | Form validation & server 401 banner, 0 crash | **PASS (Safe)** |
| **Leads: Non-Existent Search** | `###NONEXISTENT_9999###` | Empty-state card with "Clear Filters" recovery, 0 errors | **PASS** |
| **Leads: XSS & Unicode Injection**| `<script>alert('xss')</script> Elon Musk 🔥` | HTML/Script escaped as plain text literal, 0 popups | **PASS (Safe)** |
| **Comments: Malicious Payload**| `<script>fetch('/stolen')</script><b>Note</b>` | Escaped as plain text, 0 exfiltration, timeline ordered | **PASS (Safe)** |
| **Kanban: Concurrency Tokens**| Stage transitions `New` &rarr; `Contacted` &rarr; `Interested` | Optimistic lock tokens incremented `v1` &rarr; `v2` &rarr; `v3` | **PASS** |
| **Employees: Duplicate Onboarding**| Duplicate email `admin@acme.com` | Handled with conflict alert banner, 0 duplicate user | **PASS** |
| **Employees: Status Lifecycle** | Toggle active/suspended | `PATCH 200 OK`, reactive badge & button switch | **PASS** |
| **Company: Special Characters** | `Acme Corp & Co. <International> #1` | `PUT 200 OK`, persisted across reload, reverted to `Acme Corp` | **PASS** |
| **WhatsApp: Edge Account** | Third number `+15557778899`, `PHONE_EDGE_001` | `POST 201 Created`, rendered active in numbers table | **PASS** |
| **Security: Role Guard** | `employee@acme.com` direct URL navigation | Admin sidebar hidden, `/settings/company` readonly, `/employees` redirected | **PASS (Enforced)** |
| **Multi-Tenancy: Beta Isolation** | `admin@beta.com` inspection | 100% isolated to Beta data, 0 Acme records leaked | **PASS (0 Leaks)** |

