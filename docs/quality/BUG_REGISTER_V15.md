# Mini CRM V15 — Defect Register

**Date:** 2026-11-16  
**Auditor:** Antigravity QA Engineering  
**Branch:** `v15-status-assignee-qa`  

---

## Registered Defects

| Bug ID | Title | Severity | Component | Reproduction Steps | Root Cause | Fix Strategy | Status |
|:-------|:------|:---------|:----------|:-------------------|:-----------|:-------------|:-------|
| **BUG-V15-01** | Lead Detail drawer status trigger renders completely blank | **P0 - Blocker** | `lead-detail-drawer.component.ts` | 1. Open Leads page as Admin.<br>2. Click on Sarah Jenkins (`Follow-up` status).<br>3. Look at header pill next to customer name. | Template `<option [value]="opt.value">` converts numbers to strings (`"4"`). API returns string `"FollowUp"`. Model mismatch causes native `<select>` to render empty selection. | Replaced native `<select>` with custom typed status pill and popover. Canonical status mapping via `normalizeLeadStatus()`. | **RESOLVED** (Verified in TC-V15-001) |
| **BUG-V15-02** | Status dropdown opens unpolished OS native `<select>` menu | **P1 - Critical** | `lead-detail-drawer.component.ts` | 1. Click status trigger in lead drawer.<br>2. Native Chromium/OS select menu appears without design tokens or dots. | Native `<select>` element used instead of custom accessible Angular popover. | Implemented custom styled overlay with semantic color dots, checkmark, and design tokens matching Figma reference. | **RESOLVED** (Verified in TC-V15-002) |
| **BUG-V15-03** | Missing interactive Jira-style "Assigned To" control | **P1 - Critical** | `lead-detail-drawer.component.ts` | 1. Inspect Lead Details Overview.<br>2. Look at "Assigned To" under Lead Information.<br>3. It was static text, unable to reassign or search inline. | Missing interactive assignee component; previously only accessible via modal edit. | Added Jira-style searchable assignee picker with avatar initials, search filter, "Assign to me", and "Unassigned" options. | **RESOLVED** (Verified in TC-V15-007, TC-V15-008, TC-V15-009) |
| **BUG-V15-04** | Employee role cannot load company member list for assignment | **P1 - Critical** | `CompanyEndpoints.cs:71` | 1. Login as Employee.<br>2. Try to view company employees or assign leads.<br>3. Receives 403 Forbidden. | `GET /api/v1/company/employees` required `RequireCompanyAdmin` instead of `RequireCompanyMember`. | Updated `GET /api/v1/company/employees` authorization policy to `RequireCompanyMember`. | **RESOLVED** (Verified in TC-V15-013) |
| **BUG-V15-05** | Kanban card fails to update assignee name when changed in drawer | **P2 - Major** | `kanban.component.ts:777` | 1. Open Kanban board.<br>2. Click card, change assignee in drawer.<br>3. Close drawer.<br>4. Card footer still shows old assignee until page reload. | `onLeadDrawerUpdated()` copied `customerName`, `phoneNumber`, `version`, but omitted `assignedToUserName` and `assignedToUserId`. | Updated `onLeadDrawerUpdated` in `kanban.component.ts` to synchronize `assignedToUserName` and `assignedToUserId`. | **RESOLVED** (Verified in TC-V15-010) |
| **BUG-V15-06** | Notification flyout and Export menu do not dismiss on outside-click or Escape | **P2 - Major** | `shell.component.ts`, `leads.component.ts` | 1. Click notification bell or Export Data button.<br>2. Click outside anywhere on document or press Escape.<br>3. Menu remains stuck open. | Missing `@HostListener('document:click')` and `@HostListener('document:keydown.escape')`. | Added document click and Escape listeners to shell and leads components. | **RESOLVED** (Verified in TC-V15-011, TC-V15-012) |
