# Mini CRM V15 — Security Findings & Authorization Audit

**Date:** 2026-11-16  
**Auditor:** Antigravity Security & QA Engineering  
**Branch:** `v15-status-assignee-qa`  

---

## 1. Executive Summary

This security audit assesses the changes introduced in Milestone V15, which added real-time lead status modification, Jira-style lead assignment, outside-click popover dismissal, and company member querying for employees. 

All endpoints, business logic, and UI components were evaluated against:
1. Multi-tenant isolation boundaries.
2. Role-based access control (RBAC) across `PlatformOwner`, `CompanyAdmin`, and `Employee`.
3. Input validation, concurrency tokens, and injection protection.
4. Cross-tenant assignee injection prevention.

**Audit Verdict:** **PASS** — Zero vulnerabilities or authorization leakages identified.

---

## 2. Authorization & Tenant Boundary Review

### 2.1 Lead Assignment Endpoint (`PATCH /api/v1/leads/{id}/assignee`)
- **Endpoint:** `LeadEndpoints.cs`
- **Policy:** `RequireCompanyMember` (allows both Company Admin and Employees to assign leads within their company).
- **Tenant Isolation Check:**
  - `_currentUserService.GetCompanyId()` extracts the authenticated user's `CompanyId` directly from JWT claims.
  - The target lead is fetched with:
    ```csharp
    var lead = await _dbContext.Leads
        .FirstOrDefaultAsync(l => l.Id == id && l.CompanyId == companyId, cancellationToken);
    ```
    If the lead belongs to another tenant or does not exist, the query returns `null`, yielding an immediate `404 Not Found` (preventing ID enumeration across tenants).

### 2.2 Cross-Tenant Assignee Validation
- When `AssignedToUserId` is provided (non-null), `LeadService.cs` verifies:
  ```csharp
  var targetUser = await _dbContext.Users
      .AsNoTracking()
      .FirstOrDefaultAsync(u => u.Id == request.AssignedToUserId.Value && u.CompanyId == companyId, cancellationToken);

  if (targetUser == null)
  {
      return Result<LeadDetailDto>.Failure(
          "The assigned user was not found within your company.",
          ErrorType.NotFound);
  }
  ```
- **Security Guarantee:** A compromised or malicious client cannot assign a lead to a user from another company. The assignment query strictly enforces `u.CompanyId == companyId`.

### 2.3 Company Member Listing (`GET /api/v1/company/employees`)
- **Endpoint:** `CompanyEndpoints.cs`
- **Policy Change:** Changed from `RequireCompanyAdmin` to `RequireCompanyMember`.
- **Reason:** Employees must be able to view their team members to assign leads collaboratively (or reassign to teammates).
- **Data Exposure Review:**
  - Returns `UserSummaryDto` containing only safe public attributes: `Id`, `Email`, `FullName`, `Role`, `IsActive`, `CreatedAtUtc`.
  - Sensitive attributes (password hashes, security stamps, refresh tokens) are never included in the projection.
  - Queries strictly filter `WHERE u.CompanyId == companyId && u.IsActive`.
  - Administrative mutations (`POST /api/v1/company/employees`, status toggling, role editing) remain strictly guarded by `RequireCompanyAdmin`.

---

## 3. Concurrency & Data Integrity

### 3.1 Concurrency Token (`ExpectedVersion`)
- `UpdateLeadAssigneeRequest` and `UpdateLeadStatusRequest` both mandate `ExpectedVersion`.
- If two users (or tabs) attempt to assign or update the status of the same lead simultaneously:
  ```csharp
  if (lead.Version != request.ExpectedVersion)
  {
      return Result<LeadDetailDto>.Failure(
          $"Conflict: Lead version mismatch. Current version is {lead.Version}.",
          ErrorType.Conflict);
  }
  ```
- Yields HTTP `409 Conflict`.
- Prevents lost updates and racing state changes.

### 3.2 Audit Logging (`LeadActivity`)
- Every status and assignment change creates an immutable `LeadActivity` entity:
  - Recorded with `CurrentUserId`, `TimestampUtc`, and change description.
  - Preserved in PostgreSQL for traceability and compliance.
  - Broadcast via SignalR to tenant-specific group (`company-{companyId}`).

---

## 4. Verification & Automated Test Coverage

| Test Area | Scenario | Security Expectation | Result |
|:----------|:---------|:---------------------|:-------|
| Cross-tenant lead read/write | User from Company A attempts to access/assign lead of Company B | 404 Not Found (no cross-tenant leakage) | **PASS** (Unit + EF Core query verified) |
| Cross-tenant assignee injection | User attempts to assign lead to user from another company | 404 Not Found "user not found within your company" | **PASS** (`LeadServiceTests`) |
| Employee administration | Employee attempts to create new employee via `POST /api/v1/company/employees` | 403 Forbidden | **PASS** (Policy guard verified) |
| Concurrency conflict | Stale lead version passed in request payload | 409 Conflict | **PASS** (`LeadServiceTests`) |

---

## 5. Conclusion

The V15 implementation upholds strict multi-tenancy and zero trust architectural principles. No security regressions or data leakage vectors were detected.

