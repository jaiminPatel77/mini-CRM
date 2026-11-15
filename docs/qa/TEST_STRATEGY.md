# Mini CRM — Real Application A–Z GUI Testing Strategy (V7)

**Document Version:** 1.0.0  
**Primary Execution Specification:** `Prompt/MiniCRM_Antigravity_Real_GUI_A_to_Z_Testing_God_Prompt_V7.md`  
**Execution Lead:** Lead QA Architect & SDET  
**Execution Environment:** Windows 10/11 (x64) Local Testbed + Isolated SQLite Test DB + Real Chrome Automation + Native Electron Packaging

---

## 1. Quality Objectives & Philosophy

1. **Hands-On Real GUI Acceptance Testing:**
   - Unit tests, integration tests, and compilation passes are strictly supplementary signals. No feature is marked **PASS** without verified real user interaction (click, type, drag, select, navigate) in a launched application window.
2. **Double Verification Rule (Client State + Server Persistence):**
   - Every UI interaction must verify:
     1. Visual UI feedback (loading spinners, optimistic updates, animations, disabled buttons).
     2. Network/API payload and status code.
     3. Database mutation and persistence (verifying state persists across page refresh, logout/login, and app restart).
     4. SignalR live sync across multi-client sessions.
3. **Multi-Tenant Data Isolation Guard:**
   - Zero tolerance for cross-company data leakage. Company A (Acme Corp) must never see, modify, or receive events for Company B (Beta Corp).
4. **Defect Lifecycle (Mandatory Loop):**
   - Reproduce defect with minimal steps → Find root cause → Apply surgical fix → Reopen running app → Retest exact UI workflow → Run regression suite.

---

## 2. Test Execution Passes

- **Pass 1 — Real Graphical Test Environment & Inventory:**
  - Launch API server on `http://localhost:5000` with test database.
  - Launch Angular UI on `http://localhost:4200`.
  - Launch Electron client (`release/win-unpacked/Mini CRM.exe`).
  - Establish GUI Control Inventory covering all visible elements.
- **Pass 2 — Authentication & Role-Based Workflows:**
  - Test Platform Owner (`platform.owner@minicrm.local`).
  - Test Company Admin (`admin@acme.com`).
  - Test Sales Employee (`employee@acme.com`).
  - Test Company Beta Admin (`admin@beta.com`).
  - Negative auth cases: wrong password, invalid email, disabled user.
- **Pass 3 — A-to-Z Sidebar & Feature Walkthrough:**
  - Dashboard: KPI cards, 6-status breakdown, recent enquiries table, live activity timeline.
  - Leads List: search by name/phone, status filters, row selection, pagination, detail drawer.
  - Kanban Board: 6 columns, CDK drag-and-drop, card click-to-drawer, conflict handling.
  - Lead Detail Drawer: Overview, internal comments, chronological audit history.
  - Employees Management: employee invitation, status toggle, role enforcement.
  - Platform Management: company creation, admin provisioning, company code uniqueness.
  - Excel Export: selected, filtered, all scopes; formula injection sanitization; native save.
- **Pass 4 — Real Multi-Session & WhatsApp Webhook E2E:**
  - Multi-client real-time synchronization via SignalR.
  - Simulated inbound WhatsApp webhook with HMAC signature.
  - Lead creation from WhatsApp message.
- **Pass 5 — Security & UX Audit:**
  - XSS injection in comments and customer names.
  - Formula injection (CSV/DDE) in Excel export.
  - Electron security flags (`contextIsolation`, `nodeIntegration`, CSP, navigation guards).
- **Pass 6 — Regression & Release Readiness:**
  - Consecutive full-path regression passes.
  - Final Release Readiness report.
