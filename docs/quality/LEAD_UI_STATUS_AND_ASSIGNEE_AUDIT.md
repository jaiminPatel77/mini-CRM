# Mini CRM V15 — Lead UI Status & Assignee Root Cause Audit

**Audit Date:** 2026-11-16  
**Auditor:** Antigravity Senior Engineering Team  
**Branch:** `v15-status-assignee-qa`  
**Primary Specification:** `Prompt/MiniCRM_V15_Lead_Status_Assignee_Dropdown_Implementation_and_GUI_QA.md`  

---

## 1. Executive Summary

A comprehensive visual and technical audit of the Mini CRM Lead Management UI was conducted focusing on:
1. The **Status Dropdown** rendering defect reported by the user in `media_1794814180948_e2e7a995.png` (blank status pill trigger) and `media_1794814232734_15b21e5c.png` (unpolished OS native dropdown menu).
2. The absence of an interactive Jira-style **Assigned To** control with search, avatar, company team filtering, and real-time SignalR sync.
3. Dropdown dismissal flaws (outside-click and Escape key handlers missing or inconsistently implemented across top-level components).

---

## 2. Root Cause Analysis: Lead Status Dropdown Defect

### Defect Description
In `media_1794814180948_e2e7a995.png`, the Lead Details header displays:
`Sarah Jenkins [       v ]`
The status pill next to the customer name appears completely blank, despite the background Leads table showing `Follow-up` (purple badge) for the same lead. In `media_1794814232734_15b21e5c.png`, clicking this pill reveals an unstyled browser-native `<select>` dropdown menu with raw OS borders, lacking semantic color indicators, checkmarks, or modern design tokens.

### Code Location
- File: `desktop-app/src/app/features/leads/lead-detail-drawer.component.ts`
- Lines: 40–52
- Template:
  ```html
  <div class="relative status-select-wrap">
    <select
      [ngModel]="lead.status"
      (ngModelChange)="onStatusChange($event)"
      [disabled]="isUpdatingStatus()"
      class="status-select font-semibold rounded-full px-3 py-1 text-xs border"
      [ngClass]="getStatusConfig(lead.status).badgeClass"
    >
      @for (opt of statusOptions; track opt.value) {
        <option [value]="opt.value">{{ opt.label }}</option>
      }
    </select>
  </div>
  ```

### Technical Root Causes

1. **Type Mismatch in Angular Form Binding (`[value]` vs `[ngValue]`):**
   - In `LeadDetailDrawerComponent`, `statusOptions` is defined as:
     ```typescript
     readonly statusOptions = [
       { value: LeadStatus.New, label: 'New' },         // LeadStatus enum = 1
       { value: LeadStatus.Interested, label: 'Interested' }, // 2
       { value: LeadStatus.Contacted, label: 'Contacted' },   // 3
       { value: LeadStatus.FollowUp, label: 'Follow-up' },     // 4
       { value: LeadStatus.Converted, label: 'Converted' },   // 5
       { value: LeadStatus.NotInterested, label: 'Not Interested' }, // 6
     ];
     ```
   - In Angular template syntax, `<option [value]="opt.value">` converts numeric `opt.value` (`4`) into a string attribute (`"4"`).
   - In ASP.NET Core (`Program.cs:38`), `JsonStringEnumConverter` serializes `LeadStatus` as string enum names: `"FollowUp"`, `"Interested"`, `"New"`.
   - When `lead.status` arrives as `"FollowUp"`, the `<select>` model checks whether `"FollowUp"` matches `"1"`, `"2"`, `"3"`, `"4"`, `"5"`, or `"6"`. None matches!
   - Under HTML5 / Angular Forms specifications, when a `<select>` value does not match any `<option>`, the browser renders an empty/blank option as the selected trigger.
   - Contrast this with `leads.component.ts:794-797`, which calls `normalizeLeadStatus(lead.status)` and safely maps `"followup"` to `LeadStatus.FollowUp`, correctly displaying the `Follow-up` text badge in the table.

2. **Native `<select>` Styling & UX Incompatibility:**
   - The `<select>` element was styled using Tailwind utility classes (`font-semibold rounded-full px-3 py-1 text-xs border`). On Chromium / Windows Electron, native `<select>` controls cannot render custom dropdown menus, color dots, icons, or keyboard checkmarks.
   - When clicked, the OS renders a native platform popup menu outside the web application's CSS box model, violating the approved Mini CRM design tokens and Figma styling guidelines.

3. **No Outside-Click / Escape Listener on Open Menus:**
   - Native `<select>` delegates event handling to the OS, but throughout the rest of the application, custom popovers lacked standard click-outside and Escape key dismissal contracts.

---

## 3. Jira-Style "Assigned To" Control Gap Analysis

### Current Implementation
- In `lead-detail-drawer.component.ts:133-135`:
  ```html
  <div>
    <dt>Assigned To</dt>
    <dd>{{ lead.assignedToUserName ?? 'Unassigned' }}</dd>
  </div>
  ```
- The "Assigned To" field in the Lead Details Overview was static, read-only plain text.
- To reassign a lead, the user was forced to open the generic "Edit Details" modal (`showEditModal`), which also lacked employee searching, user avatar badges, and instant inline feedback.

### Backend Capabilities
- `PATCH /api/v1/leads/{id}` (`LeadEndpoints.cs:81-112`) accepts `UpdateLeadRequest` with `AssignedToUserId`.
- `LeadService.cs:259-293` already contains:
  - Multi-tenant boundary check: Ensures `AssignedToUserId` belongs to `_tenantContext.CurrentCompanyId` and `cu.IsActive == true`.
  - Concurrency enforcement: Compares `lead.Version == request.ExpectedVersion`.
  - Automatic `LeadActivity` logging with `ActivityActionType.Assigned`, previous assignee name, and new assignee name.
  - Real-time SignalR publishing: `_notificationService.PublishLeadUpdatedAsync` and `_notificationService.PublishLeadActivityAddedAsync`.
- **Missing API Enhancement:** A dedicated, lightweight `PATCH /api/v1/leads/{id}/assignee` endpoint to update assignee without having to transmit customer name and phone fields.
- **Missing API Permission Accessibility:** `GET /api/v1/company/employees` previously required `RequireCompanyAdmin`, blocking non-admin employees from viewing team member names in the assignee selector. By allowing `RequireCompanyMember` for `GET`, employees can see their company teammates while creation/status changes remain strictly `RequireCompanyAdmin`.

---

## 4. Remediation Plan

1. **Custom Accessible Status Dropdown:**
   - Replace native `<select>` in `lead-detail-drawer.component.ts` with a custom pill button trigger and floating popover menu.
   - Utilize canonical `normalizeLeadStatus()` to guarantee 100% accurate status resolution regardless of whether backend returns number or string.
   - Display semantic color dot, current status label, and chevron icon.
   - Inside popover: 6 status options with dot, label, and active checkmark `✓`.
   - Implement `@HostListener('document:click')` and `@HostListener('document:keydown.escape')` for outside-click and Escape key dismissal.
   - Prevent duplicate updates and handle 409 Concurrency Conflicts gracefully.

2. **Jira-Style Searchable Assignee Picker:**
   - In `lead-detail-drawer.component.ts`: Add interactive Assignee trigger pill displaying user avatar/initials, full name, and chevron.
   - Dropdown menu featuring:
     - Search input with auto-focus.
     - "Unassigned" quick option.
     - "Assign to me" shortcut if permitted and not currently assigned.
     - Search-filtered list of active company team members with avatars and role badges.
     - Selected checkmark `✓` on the active assignee.
   - Atomic update via `LeadsService`, refreshing drawer, timeline, and parent list/Kanban boards.

3. **Global Dropdown Standard:**
   - Standardize click-outside and Escape dismissal on shell notifications, lead table exports, Kanban menus, and platform modals.

