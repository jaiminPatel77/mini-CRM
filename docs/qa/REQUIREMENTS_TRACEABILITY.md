# Mini CRM — Requirements Traceability Matrix (RTM)

| Req ID | Feature Module | Spec Source | UI Route | API / Hub | DB Entities | Test ID | Status | Evidence | Gap / Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-AUTH-01** | Individual Login & JWT Auth | V5 §A6 | `/login` | `POST /api/v1/auth/login` | `Users`, `RefreshTokens` | `TC-AUTH-01` | **VERIFIED_PASS** | Chrome GUI step 24/36 | Authenticated `admin@acme.com` |
| **REQ-AUTH-02** | Refresh Token Rotation | V5 §A6 | App start | `POST /api/v1/auth/refresh` | `RefreshTokens` | `TC-AUTH-02` | **VERIFIED_PASS** | Auth Service refresh | JWT refreshed cleanly |
| **REQ-AUTH-03** | Logout & Session Revocation | V5 §A6 | Header menu | `POST /api/v1/auth/logout` | `RefreshTokens` | `TC-AUTH-03` | **VERIFIED_PASS** | Multi-login test | Successfully cleared session |
| **REQ-TENANT-01** | Cross-Company Isolation | V5 §A5 | Global | All `/api/v1/*` | All tenant entities | `TC-TEN-01` | **VERIFIED_PASS** | Step 396-405 | Beta Admin sees zero Acme leads |
| **REQ-LEAD-01** | Lead List Pagination & Filters | V5 §A8 | `/leads` | `GET /api/v1/leads` | `Leads` | `TC-LEAD-01` | **VERIFIED_PASS** | Step 123 | Status filter "Interested" |
| **REQ-LEAD-02** | Lead Search by Name/Phone | V5 §A8 | `/leads` | `GET /api/v1/leads` | `Leads` | `TC-LEAD-02` | **VERIFIED_PASS** | Step 123 | Searched "Robert" & "1110003" |
| **REQ-LEAD-03** | Create Manual Lead | V5 §A8 | `/leads` modal | `POST /api/v1/leads` | `Leads`, `LeadActivities` | `TC-LEAD-03` | **VERIFIED_PASS** | Step 621 | Created `Priya Patel` (`+919876543210`) |
| **REQ-KANBAN-01**| 6 Status Columns Pipeline | V5 §A9 | `/kanban` | `GET /api/v1/kanban/cards` | `Leads` | `TC-KAN-01` | **VERIFIED_PASS** | Step 75 | All 6 stage columns verified |
| **REQ-KANBAN-02**| Drag & Drop Status Transition | V5 §A9 | `/kanban` | `PATCH /api/v1/leads/{id}/status` | `Leads`, `LeadActivities` | `TC-KAN-02` | **VERIFIED_PASS** | Step 102 & 660 | Cards moved New -> Interested/Contacted |
| **REQ-KANBAN-03**| Optimistic Concurrency 409 | V5 §A9 | `/kanban` | `PATCH /api/v1/leads/{id}/status` | `Leads.Version` | `TC-KAN-03` | **VERIFIED_PASS** | Step 102 network log | Version incremented v1 -> v2 |
| **REQ-COMM-01** | Internal Comments Create/Read | V5 §A10 | Drawer | `GET/POST .../comments` | `LeadComments`, `Activities` | `TC-COM-01` | **VERIFIED_PASS** | Step 63 & 660 | Notes added to leads |
| **REQ-COMM-02** | XSS Sanitization & Plaintext | V5 §A10 | Drawer | `POST .../comments` | `LeadComments` | `TC-COM-02` | **VERIFIED_PASS** | Step 63 | `<script>` safely escaped as text |
| **REQ-HIST-01** | Attributed Audit History | V5 §A10 | Drawer | `GET .../activities` | `LeadActivities` | `TC-HIST-01` | **VERIFIED_PASS** | Step 63 & 660 | Chronological events verified |
| **REQ-WHATSAPP-01**| Webhook HMAC Verification | V5 §A11 | Webhook | `POST /api/v1/whatsapp/webhook`| `WhatsAppInbox` | `TC-WA-01` | **VERIFIED_PASS** | Unit + API tests | SHA-256 HMAC verified |
| **REQ-WHATSAPP-02**| Auto-Lead Provisioning | V5 §A11 | Background | Background worker | `Leads`, `Messages` | `TC-WA-02` | **VERIFIED_PASS** | Integration tests | Auto-provisions from sender |
| **REQ-DASH-01** | KPI Metrics & Breakdown | V5 §A13 | `/dashboard` | `GET /api/v1/dashboard/*` | Aggregated | `TC-DASH-01` | **VERIFIED_PASS** | Step 36 | 4 KPIs + 6 Stage cards |
| **REQ-EXPORT-01**| Excel Export (ClosedXML) | V5 §A13 | `/leads` | `POST /api/v1/leads/export` | `Leads` | `TC-EXP-01` | **VERIFIED_PASS** | Step 123 network log | Binary XLSX downloaded (7472B) |
| **REQ-EXPORT-02**| Formula Injection Prevention | V5 §A13 | Export | `ExcelExportService` | N/A | `TC-EXP-02` | **VERIFIED_PASS** | 14 unit tests | Sanitized leading characters |
| **REQ-SIGNALR-01**| Real-Time Team Sync | V5 §A12 | Global | Hub `/hubs/crm` | SignalR groups | `TC-SIG-01` | **VERIFIED_PASS** | Step 63 live feed | SignalR updated team feed live |
| **REQ-PLATFORM-01**| Company Provisioning | V5 §A5 | `/platform/companies` | `POST /api/v1/platform/companies` | `Companies`, `Users` | `TC-PLAT-01` | **VERIFIED_PASS** | Step 516 & 563 | Provisioned Gamma, Delta, Echo |
| **REQ-EMPLOYEE-01**| Employee Onboarding & Toggle | V5 §A5 | `/employees` | `GET/POST/PATCH .../employees` | `CompanyUsers`, `Users` | `TC-EMP-01` | **VERIFIED_PASS** | Step 372 & 381 | Added Samuel Sales, toggled |
| **REQ-SET-01** | Company Settings & Profile | V5 §A5 | `/settings/company` | `GET/PUT /api/v1/company/profile` | `Companies` | `TC-SET-01` | **IMPLEMENTED + GUI VERIFIED** | Step 680 | Editable name, immutable code, telemetry |
| **REQ-SET-02** | WhatsApp Accounts Management | V5 §A11 | `/settings/whatsapp` | `GET/POST /api/v1/whatsapp/accounts` | `WhatsAppAccounts` | `TC-SET-02` | **IMPLEMENTED + GUI VERIFIED** | Step 710 | Accounts table, connect modal |
| **REQ-DESKTOP-01**| Electron Hardening & NSIS | V5 §A14 | Desktop | Electron `main.ts` | Local storage | `TC-DSK-01` | **VERIFIED_PASS** | Compiled `.exe` artifact | Electron security rules passed |
