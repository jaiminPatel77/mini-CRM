# Mini CRM — Windows Desktop Manual Testing Guide

**Target Application:** Mini CRM Multi-Tenant Windows Desktop App  
**Platform:** Windows 10 / Windows 11 (x64)  
**Environment:** Local Development / Staging Testbed

---

## 1. Prerequisites & Environment Setup

### 1.1 Start Database Infrastructure
Ensure Docker Desktop is running on your Windows machine, then start the PostgreSQL database:
```powershell
# From repository root
cd infrastructure
docker-compose up -d
```
Verify PostgreSQL is healthy on `localhost:5432` (`minicrm_db`).

### 1.2 Launch Backend API (.NET 10 LTS)
In a dedicated PowerShell window:
```powershell
cd backend/src/MiniCRM.Api
dotnet run
```
The API listens on `http://localhost:5000` (or configured HTTPS port).  
Database migrations and seed data (`platform.owner@minicrm.local`, sample company `Acme Corp`, admin `admin@acme.com`) will auto-initialize on first run.

### 1.3 Launch Electron Desktop Application
In a second PowerShell window:
```powershell
cd desktop-app
npm run electron:dev
```
The native Windows desktop window will launch displaying the Mini CRM login screen.

---

## 2. Manual Testing Scenarios & Test Checklist

### Scenario 1: Platform Owner Login & Company Provisioning
1. **Action:** Log in with Platform Owner credentials:
   - Email: `platform.owner@minicrm.local`
   - Password: `<platform-owner-password>`
2. **Verification:**
   - Navigates to `/platform/companies`.
   - Sidebar displays "Companies" navigation tab.
   - Company listing table loads existing companies (`Acme Corp`, etc.).
   - Click **"Create Company"**:
     - Name: `Starlight Logistics`
     - Code: `STAR`
     - Admin Email: `admin@starlight.local`
     - Admin Name: `Sarah Connor`
     - Temporary Password: `Admin@Starlight123!`
   - Submit form. Verify new company appears in the table with status `Active`.
   - Click "Log out" in the user dropdown.

---

### Scenario 2: Company Admin Login & Team Management
1. **Action:** Log in as Company Admin:
   - Email: `admin@acme.com` (or `admin@starlight.local`)
   - Password: `Admin@Password123!`
2. **Verification:**
   - Navigates to `/dashboard`.
   - Sidebar shows Dashboard, Leads, Kanban, Employees, and Settings.
   - Click **"Employees"** in sidebar:
     - Table shows active members.
     - Click **"Invite Employee"**:
       - Full Name: `John Sales`
       - Email: `john.sales@acme.com`
       - Role: `Employee`
       - Password: `Sales@User123!`
     - Submit form. Verify John appears with role `Employee` and status `Active`.
     - Click the toggle switch next to John to deactivate/activate. Confirm immediate status update.

---

### Scenario 3: Real-Time Kanban Board & Drag-and-Drop
1. **Action:** Navigate to **"Kanban"** (`/kanban`):
2. **Verification:**
   - 6 columns render according to specs: `New`, `Contacted`, `Interested`, `Under Review`, `Won`, `Lost`.
   - Each column displays its lead count badge.
3. **Drag and Drop Action:**
   - Pick up a lead card from `New` and drag it into `Interested`.
   - Drop the card. Card snaps into place.
   - Notice the column counters update instantly.
   - Open a second browser or desktop window signed in as `admin@acme.com`. Perform a drag in Window 1 and observe Window 2 updating in real-time via SignalR without page refresh.

---

### Scenario 4: WhatsApp Inbound Webhook Simulation
To simulate an inbound customer WhatsApp message without Meta Cloud credentials:
1. **Action:** Send a simulated webhook POST to the backend via PowerShell:
   ```powershell
   $body = @{
       object = "whatsapp_business_account"
       entry = @(
           @{
               id = "WHATSAPP_BUSINESS_ACCOUNT_ID"
               changes = @(
                   @{
                       field = "messages"
                       value = @{
                           messaging_product = "whatsapp"
                           metadata = @{
                               display_phone_number = "15551234567"
                               phone_number_id = "YOUR_PHONE_NUMBER_ID"
                           }
                           contacts = @(
                               @{
                                   profile = @{ name = "Alice Cooper" }
                                   wa_id = "15559876543"
                               }
                           )
                           messages = @(
                               @{
                                   from = "15559876543"
                                   id = "wamid.HBgLMTU1NTk4NzY1NDMVAgARGBI"
                                   timestamp = "1731600000"
                                   type = "text"
                                   text = @{ body = "Hello, I am interested in your enterprise pricing." }
                               }
                           )
                       }
                   }
               )
           }
       )
   } | ConvertTo-Json -Depth 10

   # Post to webhook inbox endpoint
   Invoke-RestMethod -Uri "http://localhost:5000/api/v1/whatsapp/webhook" -Method POST -Body $body -ContentType "application/json"
   ```
2. **Verification:**
   - Backend inbox worker processes payload within 3 seconds.
   - Lead table and Kanban board automatically display a new lead for `Alice Cooper`.
   - `FirstMessage` and `LastMessage` reflect `"Hello, I am interested in your enterprise pricing."`.

---

### Scenario 5: Lead Detail Drawer, Internal Comments & Live Audit History
1. **Action:**
   - Go to **"Leads"** or **"Dashboard"**.
   - Click on the lead `Alice Cooper`.
2. **Verification:**
   - Slide-out drawer opens smoothly from the right side.
   - Header displays customer name, phone number, and status dropdown.
   - **Internal Comments Section:**
     - Type a note: `"Spoke on WhatsApp. Scheduled a demo for Friday."`
     - Click **"Add Comment"**.
     - Comment immediately appears in the conversation stream with author badge and timestamp.
     - Test XSS defense: Enter `<script>alert('test')</script><b>Bold Note</b>`.
     - Confirm text renders safely as plain text without alert popup or HTML formatting.
   - **Activity History Feed:**
     - The activity timeline below displays chronological audit cards:
       - `Created via WhatsApp`
       - `Status Changed: New -> Contacted`
       - `Comment Added: "Spoke on WhatsApp..."`

---

### Scenario 6: Executive Dashboard & Live Metrics
1. **Action:** Navigate to **"Dashboard"** (`/dashboard`).
2. **Verification:**
   - Top KPI cards show:
     - **Total Leads**
     - **Conversion Rate %**
     - **Total WhatsApp Messages**
     - **Unassigned Leads**
     - **Leads Today / This Week**
   - 6-Status breakdown cards reflect accurate counts for each pipeline stage.
   - **Recent Enquiries:** Displays the latest leads. Clicking any row opens the Lead Detail Drawer.
   - **Live Team Activity Feed:** Shows real-time updates as teammates comment or move leads.

---

### Scenario 7: Excel Export & Native Windows File Dialog
1. **Action:** Navigate to **"Leads"** (`/leads`).
2. **Verification:**
   - Checkboxes are visible on each lead row, plus a master checkbox in the header.
   - Select 2 specific leads.
   - Click the **"Export Excel"** dropdown button in the table header toolbar.
   - Choose **"Export Selected (2)"**.
3. **Native Windows Dialog Check:**
   - Electron opens the native Windows Save File dialog (via `file:save-dialog` bridge).
   - Filename defaults to `leads_export_YYYYMMDD_HHmmss.xlsx`.
   - Choose a destination folder (e.g. `Downloads` or `Desktop`) and click **Save**.
   - Open the resulting `.xlsx` in Microsoft Excel.
   - Confirm columns: Lead ID, Customer Name, Phone, WhatsApp ID, Status, Source, Assigned To, Created At, Last Message.
   - Confirm formula injection protection: any special characters (`=`, `@`, `+`, `-`) are cleanly sanitized without triggering Excel DDE warnings.

---

## 3. Testing Sign-Off Checklist

- [ ] Platform Owner login & multi-company creation verified.
- [ ] Company Admin employee invitation & status toggle verified.
- [ ] Real-time Kanban board drag-and-drop & SignalR sync verified.
- [ ] WhatsApp inbound webhook processing verified.
- [ ] Lead detail slide-out drawer & internal comments verified.
- [ ] XSS script tag plain-text sanitization verified.
- [ ] Live audit activity history verified.
- [ ] Dashboard KPI metrics & recent enquiry drawer trigger verified.
- [ ] Excel export with native Windows file dialog verified.
- [ ] Electron shell security (contextIsolation, devtools disabled in prod) verified.

