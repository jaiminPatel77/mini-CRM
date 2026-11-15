# Feature Design: Per-Company Admin & Employee User Limits

## 1. Overview
Enterprise multi-tenant environments require strict commercial and operational governance over resource consumption. Per-Company User Limits enforce maximum allowable active Company Admins and Employees per tenant, preventing seat over-allocation and ensuring license compliance.

---

## 2. Database Schema Design (Pending User Approval)

```mermaid
erDiagram
    COMPANIES ||--o| COMPANY_USER_LIMITS : constrained_by

    COMPANIES {
        uuid CompanyId PK
        string CompanyName
        string CompanyCode UK
        int Status
    }

    COMPANY_USER_LIMITS {
        uuid LimitId PK
        uuid CompanyId FK,UK
        int MaxAdmins "Nullable or -1 for unlimited; Minimum 1"
        int MaxEmployees "Nullable or -1 for unlimited; >= 0"
        datetime CreatedAt
        datetime UpdatedAt
    }
```

### 2.1 Entity Model

```csharp
public class CompanyUserLimits : BaseEntity
{
    public Guid LimitId { get; set; } = Guid.NewGuid();
    
    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }

    /// <summary>
    /// Maximum allowed active Company Admins. Null indicates unlimited. Minimum value is 1.
    /// </summary>
    public int? MaxAdmins { get; set; } = 2;

    /// <summary>
    /// Maximum allowed active Employees. Null indicates unlimited. Minimum value is 0.
    /// </summary>
    public int? MaxEmployees { get; set; } = 10;
}
```

---

## 3. Concurrency Control & Atomic Enforcement Strategy

### 3.1 The Race Condition Problem
A naive check-then-insert implementation (`count = CountAsync(); if (count < max) Insert();`) is vulnerable to race conditions under concurrent requests. If 1 seat remains and two admins submit new users simultaneously, both threads evaluate `count < max` as true and insert, violating the tenant's tier limit.

### 3.2 Row-Level Locking (`FOR UPDATE`) in PostgreSQL
To guarantee serializable seat consumption:
1. Begin an explicit database transaction (`IsolationLevel.ReadCommitted`).
2. Lock the target company's `CompanyUserLimits` row:
   ```sql
   SELECT "LimitId", "MaxAdmins", "MaxEmployees" 
   FROM "CompanyUserLimits" 
   WHERE "CompanyId" = @companyId 
   FOR UPDATE;
   ```
3. In EF Core on PostgreSQL:
   ```csharp
   using var tx = await _dbContext.Database.BeginTransactionAsync(ct);
   
   // Acquire exclusive row lock on limits
   var limits = await _dbContext.CompanyUserLimits
       .FromSqlInterpolated($"SELECT * FROM \"CompanyUserLimits\" WHERE \"CompanyId\" = {companyId} FOR UPDATE")
       .FirstOrDefaultAsync(ct);

   var activeCount = await _dbContext.CompanyUsers
       .CountAsync(cu => cu.CompanyId == companyId && cu.Role == role && cu.IsActive, ct);

   if (limits != null && limits.GetMaxForRole(role).HasValue && activeCount >= limits.GetMaxForRole(role).Value)
   {
       throw new CapacityExceededException($"Company has reached its seat limit of {limits.GetMaxForRole(role)} active {role}s.");
   }

   _dbContext.CompanyUsers.Add(newUser);
   await _dbContext.SaveChangesAsync(ct);
   await tx.CommitAsync(ct);
   ```
4. For SQLite (during unit/local testing): SQLite locks the entire database file during writes, which naturally serializes transactions.

---

## 4. Limit Lowering & Role Change Business Rules

1. **Rejection on Inadequate Capacity:**
   - The Platform Owner cannot lower `MaxEmployees` below the current number of active employees.
   - If a company currently has 7 active employees and the Platform Owner attempts to set `MaxEmployees = 5`, the backend rejects the request with HTTP 400 Bad Request:
     `"Cannot reduce employee limit to 5. The company currently has 7 active employees. Deactivate at least 2 employees before reducing the limit."`
2. **Minimum 1 Admin Rule:**
   - `MaxAdmins` must be at least `1`. A company cannot have `MaxAdmins = 0`.
3. **Role Elevation / Demotion Enforcement:**
   - Promoting an Employee to Admin verifies `MaxAdmins` capacity.
   - Demoting an Admin to Employee verifies `MaxEmployees` capacity.
4. **Last Admin Protection:**
   - Deactivating an Admin is blocked if that user is the sole remaining active Admin in the company.

---

## 5. API Endpoints Specification

| Method | Route | Authorization | Description |
|---|---|---|---|
| `GET` | `/api/v1/platform/companies/{id}/user-limits` | Platform Owner | Retrieves current limits and active usage counts |
| `PUT` | `/api/v1/platform/companies/{id}/user-limits` | Platform Owner | Sets new limits (with capacity validation) |
| `GET` | `/api/v1/company/capacity` | Company Admin | Returns current seat utilization (e.g. `Admins: 1/2`, `Employees: 8/10`) |

---

## 6. UI Experience

- **Platform Owner Provisioning Modal:** Form fields for `Max Admins` (default 2) and `Max Employees` (default 10 or checkbox for "Unlimited").
- **Platform Owner Company Detail View:** Interactive limit slider/input with current active count indicators and immediate validation.
- **Company Admin User Management View:**
  - Progress bar badge: `"Employees: 8 / 10 seats used"`.
  - When reaching 100% capacity: Amber banner `"Seat limit reached. Contact Platform Owner to upgrade license."`
  - The "+ Add Employee" button is disabled with an explanatory tooltip when the limit is reached.

