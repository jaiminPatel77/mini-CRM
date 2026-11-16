# Mini CRM V15 — Global Dropdown & Popover Inventory

**Audit Date:** 2026-11-16  
**Auditor:** Antigravity QA & Engineering  
**Branch:** `v15-status-assignee-qa`  

---

## 1. Inventory Matrix

| Control Name | Location (File / Line) | Type | Trigger Mechanism | Outside-Click Behavior | Escape Key Behavior | Focus / Stacking Context | Remediation Action |
|:-------------|:----------------------|:-----|:------------------|:-----------------------|:--------------------|:-------------------------|:-------------------|
| **Lead Status Selector** | `lead-detail-drawer.component.ts:40` | Custom Popover | Click on Status Pill | Dismisses dropdown | Closes dropdown | Stacking z-index 70 (over drawer z-60) | **REMEDIATED**: Converted from broken native `<select>` to custom accessible popover with color dots, checkmark, and keyboard support. |
| **Lead Assignee Picker** | `lead-detail-drawer.component.ts:133` | Jira-style Searchable Combobox | Click on Assignee Pill | Dismisses dropdown | Closes dropdown | Stacking z-index 70 (over drawer z-60) | **IMPLEMENTED**: Created Jira-style searchable picker with initials avatar, "Assign to me", and member list. |
| **Notification Flyout** | `shell.component.ts:121` | Popover Menu | Click on Bell Button | Dismisses flyout | Closes flyout | Stacking z-index 50 | **REMEDIATED**: Added `@HostListener` for outside click and Escape key dismissal. |
| **Export Leads Menu** | `leads.component.ts:49` | Popover Menu | Click on "Export Data" | Dismisses menu | Closes menu | Stacking z-index 20 | **REMEDIATED**: Added `@HostListener` for outside click and Escape key dismissal. |
| **Kanban Card Action Menu** | `kanban.component.ts:156` | Context Popover | Click on Card 3-dot Button | Dismisses menu | Closes menu | Stacking z-index 30 | **REMEDIATED**: Added document click listener for outside-click dismissal. |
| **Lead Edit Details Modal** | `lead-detail-drawer.component.ts:284` | Centered Modal | Click "Edit Details" | Dismisses modal (backdrop) | Closes modal | Stacking z-index 70 | Verified backdrop dismissal and added Escape listener. |
| **New Lead Modal** | `leads.component.ts:220` | Centered Modal | Click "+ Add Lead" | Dismisses modal (backdrop) | Closes modal | Stacking z-index 50 | Verified backdrop dismissal and added Escape listener. |
| **Provision Company Modal** | `platform-companies.component.ts:81` | Centered Modal | Click "+ Provision Company" | Dismisses modal (backdrop) | Closes modal | Stacking z-index 50 | Verified backdrop dismissal and added Escape listener. |
| **Company Limits Modal** | `platform-companies.component.ts:172` | Centered Modal | Click "Limits" in company row | Dismisses modal (backdrop) | Closes modal | Stacking z-index 50 | Verified backdrop dismissal and added Escape listener. |
| **Compose Announcement Modal** | `announcements.component.ts:199` | Centered Modal | Click "+ Compose Announcement" | Dismisses modal (backdrop) | Closes modal | Stacking z-index 50 | Verified backdrop dismissal and added Escape listener. |

---

## 2. Standard Interaction Rules

1. **Opening / Toggling:**
   - Single click on trigger element toggles open state.
   - Any other open top-level popover is closed automatically.

2. **Outside-Click Dismissal:**
   - Clicking outside the boundary of an open dropdown or popover immediately closes it without triggering actions on the background content.
   - For modals with form inputs, backdrop click confirms cancellation.

3. **Escape Key Handling:**
   - Pressing the `Escape` key closes the currently open popover or topmost modal and restores focus to the trigger element where applicable.

4. **Selection & Action:**
   - Selecting an option in single-select popovers (Status, Assignee, Export, Kanban action) performs the action and dismisses the menu.

