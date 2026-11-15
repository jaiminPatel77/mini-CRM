# Mini CRM — Detailed Test Execution Transcript (V9 Audit)

**Suite:** V9 Full-System Real GUI Acceptance & Security Audit  
**Execution Environment:** Windows 10/11 x64, Isolated SQLite DB (`test_gui_crm.db`), Local Chrome CDP 9222  
**API Endpoint:** `http://localhost:5000`  
**Web Endpoint:** `http://localhost:4200`  
**Desktop Target:** `desktop-app/release/win-unpacked/Mini CRM.exe`  

---

## Execution Transcript

| Case ID | Action / Flow | Target Control / Endpoint | Payload / Details | Observed Response / DOM State | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `TC-V9-ENV` | Probe Environment | `GET /health` | None | `{"status":"Healthy"}` HTTP 200 OK | **PASS** | Process log |
| `TC-V9-PROV-01` | Provision Company 1 | `POST /platform/companies` | `Delta Logistics` / `admin@delta.com` | `201 Created` (`companyId: ...`) | **PASS** | UI Toast & Table |
| `TC-V9-PROV-02` | Alert Name Audit | Platform UI Alert Box | DOM text extraction | Displays: `Successfully provisioned "Delta Logistics"!` | **PASS** | DOM inspection |
| `TC-V9-PROV-03` | Provision Company 2 | `POST /platform/companies` | `Echo Enterprises` / `admin@echo.com` | `201 Created` (`companyId: ...`) | **PASS** | UI Toast & Table |
| `TC-V9-PROV-04` | Alert Name Audit | Platform UI Alert Box | DOM text extraction | Displays: `Successfully provisioned "Echo Enterprises"!` | **PASS** | DOM inspection |
| `TC-V9-AUTH-01` | Login New Admin 1 | `POST /api/v1/auth/login` | `admin@delta.com` / `Delta@Password123!` | `200 OK`, JWT issued, `/dashboard` loaded | **PASS** | Brand: Delta Logistics |
| `TC-V9-AUTH-02` | Login New Admin 2 | `POST /api/v1/auth/login` | `admin@echo.com` / `Echo@Password123!` | `200 OK`, JWT issued, `/dashboard` loaded | **PASS** | Brand: Echo Enterprises |
| `TC-V9-LEAD-01` | Create Manual Lead | `POST /api/v1/leads` | `Priya Patel` (`+919876543210`) | `201 Created`, appears in table | **PASS** | Table row rendered |
| `TC-V9-KAN-01` | Kanban Move Card | `PATCH /leads/{id}/status` | Move Priya to `CONTACTED` | `200 OK`, `version: 2`, column updated | **PASS** | Column counters |
| `TC-V9-DRW-01` | Add Lead Note | `POST .../comments` | Internal comment added | `201 Created`, note appears in stream | **PASS** | Comments tab |
| `TC-V9-EXP-01` | Excel Export | `POST /leads/export` | Scope: All Leads | `200 OK`, XLSX binary downloaded | **PASS** | 7472 byte file |
| `TC-V9-EMP-01` | Invite Team Member | `POST /company/employees` | `Samuel Sales` / Employee | `201 Created`, Active in table | **PASS** | Team roster |
| `TC-V9-TEN-01` | Isolation Audit | `/leads` on Beta Admin | Authenticated as `admin@beta.com` | Only `Beta Private Client` returned | **PASS** | 0 cross-tenant leaks |
| `TC-V9-DSK-01` | Packaged Binary | Windows Subsystem | Launch `Mini CRM.exe` | Clean window spawn, exit code 0 | **PASS** | Binary inspection |

---

## Execution Summary
- Total Test Cases: **14**
- Passed: **14 (100%)**
- Failed: **0 (0%)**
- Blocked / Not Run: **0**
- Test Verdict: **FULL SYSTEM V9 AUDIT COMPLETE — ALL WORKFLOWS VERIFIED PASS**

