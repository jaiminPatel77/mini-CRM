# Baseline Screenshot Discrepancy Findings & Root Cause Analysis

## Investigation Summary
A comprehensive audit was performed comparing the approved UI reference designs (`dashboard-platform-owner.png`, `dashboard-admin.png`, `dashboard-employee.png`) and the real running application (`localhost:4200` & `localhost:5000`).

---

### Finding 1: Platform Owner Total Companies Discrepancy (7 vs None)
- **Observed Behavior:**
  In `dashboard-platform-owner.png`, the "Total Companies" KPI displays `7`. In the running application, the KPI displays `7` due to a hardcoded fallback expression:
  ```typescript
  // platform-dashboard.component.ts line 71
  {{ summary()?.totalCompanies ?? 7 }}
  ```
  However, in the "Platform Companies Overview" table below, when authenticated with a platform owner token whose claim or company route returns `[]` or encounters an error, the table renders "No companies provisioned yet".
- **Root Cause:**
  1. The KPI fallback `?? 7` masks whether the API returned an empty array, a zero count, or if the request failed.
  2. The table call `loadPlatformCompanies()` caught exceptions silently:
     ```typescript
     try {
       const res = await firstValueFrom(this.http.get<PlatformCompanySummaryDto[]>('/api/v1/platform/companies'));
       return res || [];
     } catch {
       return [];
     }
     ```
  3. When the SQLite test database had not yet seeded 7 companies, the API returned 0 or 1 company while the KPI rendered `7`.
- **Resolution Plan:**
  - Remove all hardcoded number fallbacks (`?? 7`).
  - Render explicit skeleton loaders while loading.
  - Distinguish strictly between `0` (real zero records provisioned) and `--` (error/unreachable API).
  - Surface actionable error states rather than silently eating HTTP failures.

---

### Finding 2: Platform Owner Tenant Growth Chart (7 vs 248)
- **Observed Behavior:**
  In `dashboard-platform-owner.png`, the "Tenant Growth (Last 6 Months)" widget displays a headline label `248` with a smooth SVG spline chart. In the running application, the total company count is actually `1` or `7`, but the widget displayed `248` with static SVG `<path>` coordinates copied directly from the visual design mock.
- **Root Cause:**
  The backend `/api/v1/platform/dashboard/summary` endpoint currently provides only `recentProvisioning` (last 7 days count) and does not provide a 6-month historical monthly bucket aggregation (`IReadOnlyList<MonthlyTenantMetric>`). The component therefore fell back to the static SVG mockup data.
- **Resolution Plan:**
  - Add historical month-by-month aggregation to `ICompanyService.GetPlatformSummaryAsync` (or a dedicated `/platform/metrics/tenant-growth` endpoint).
  - Dynamically scale the SVG spline line points based on actual historical data.
  - When historical tenant data covers less than 2 months, display a clear, honest empty/initial state: `"Baseline accumulating (X tenants provisioned)"` instead of fabricated curves and fake counts.

---

### Finding 3: WhatsApp KPI vs Integration Widget (4 vs 394)
- **Observed Behavior:**
  In `dashboard-platform-owner.png`, the "Multi-tenant WhatsApp" integration row states `(394 accounts)`, whereas the KPI card displays `4` (or actual active WhatsApp accounts in the database).
- **Root Cause:**
  The integration status list was rendered as a static HTML template block in `platform-dashboard.component.html`:
  ```html
  <div class="text-xs font-semibold text-slate-800">Multi-tenant WhatsApp (394 accounts)</div>
  ```
  The count `394` was hardcoded text from the high-fidelity Figma mockup rather than a dynamic binding to `summary()?.activeWhatsAppAccounts`.
- **Resolution Plan:**
  - Bind the integration account count dynamically:
    ```html
    Multi-tenant WhatsApp ({{ summary()?.activeWhatsAppAccounts ?? 0 }} accounts)
    ```
  - Bind the connection status indicator strictly to real operational state: if 0 accounts or provider unconfigured, state "0 configured - Inactive", never show a false green "Active".

---

### Finding 4: Fabricated Trend Percentages (+12%, +18% vs Prior Period)
- **Observed Behavior:**
  Across both Platform Owner and Company Admin dashboards, KPI cards show green up-arrows with percentages like `↑ +12% vs. prior period` or `↑ +18%`.
- **Root Cause:**
  The backend database holds current snapshot data, but historical snapshots (prior 30-day window) are not tracked for standard leads or tenant counts. The frontend templates hardcoded these percentage strings to match the pixel-perfect reference images.
- **Resolution Plan:**
  - In accordance with V13 Non-Negotiable Data Contract:
    - Omit the percentage trend badge or display `--` when comparative baseline data does not exist.
    - Provide a tooltip: `"Comparative trend requires at least 14 days of historical data"`.
    - Only display trend percentages when calculated against real historical records.

---

### Finding 5: Mock Issue Register & Synthetic Lead Volumes
- **Observed Behavior:**
  In `platform-dashboard.component.ts` (lines 637-643 and 653-659), synthetic data arrays exist:
  ```typescript
  readonly issues = signal<IssueItem[]>([
    { id: '#ISS-1427', title: 'WhatsApp sync failing', company: 'Acme Retail' ... }
  ]);
  private readonly mockLeadCounts = ['46,892', '31,204', '28,311', '21,947', '17,503'];
  ```
- **Root Cause:**
  These were temporary mocks introduced during Phase C visual parity to match the reference images before backend platform telemetry endpoints were completed.
- **Resolution Plan:**
  - Remove synthetic `mockLeadCounts` and bind directly to `company.leadCount` returned by the backend `PlatformCompanySummaryDto`.
  - For Platform Issues: Connect to actual system audit logs / failed webhook retries queue (`WhatsAppInbox.Count(Status == Failed)`). If no issues exist, display `"All platform systems operational (0 open issues)"`.

---

### Finding 6: Sidebar Navigation Active State Collision
- **Observed Behavior:**
  In `shell.component.ts`, several navigation items route to `/dashboard` or `/platform` because individual feature pages were grouped (e.g. `CRM Health`, `Integrations`, `Audit Logs`, `Settings` all point to `/dashboard`).
  Because `routerLinkActive="bg-blue-50 text-blue-600 font-semibold border-blue-200"` was applied without `[routerLinkActiveOptions]="{ exact: true }"`, navigating to `/dashboard` caused multiple sidebar links to appear simultaneously selected!
- **Root Cause:**
  Missing `[routerLinkActiveOptions]="{ exact: true }"` on generic or root routes, plus multiple navigation items sharing identical destination routes.
- **Resolution Plan:**
  - Add `[routerLinkActiveOptions]="{ exact: true }"` to every route item.
  - Implement distinct routes or tab query parameters (e.g. `/platform?tab=provisioning`, `/platform?tab=health`) or tag secondary items with `"Coming Soon"` / distinct modals so that navigation visual states are 100% deterministic and unambiguous.

