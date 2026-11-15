# Mini CRM — Database Schema Specification

## Overview
Mini CRM utilizes a single shared PostgreSQL database with logical tenant isolation via `CompanyId` columns on all tenant-owned entities.

## Entity Relationship Overview

```mermaid
erDiagram
    Companies ||--o{ CompanyUsers : "has members"
    Users ||--o{ CompanyUsers : "belongs to"
    Companies ||--o{ WhatsAppAccounts : "owns"
    Companies ||--o{ Leads : "owns"
    WhatsAppAccounts ||--o{ Leads : "provenance"
    Leads ||--o{ Messages : "contains"
    Leads ||--o{ LeadComments : "has"
    Leads ||--o{ LeadActivities : "logs"

    Companies {
        uuid CompanyId PK
        varchar CompanyName
        varchar CompanyCode UK
        int Status
        timestamp CreatedAt
        timestamp UpdatedAt
    }

    Users {
        uuid UserId PK
        varchar FullName
        varchar Email UK
        boolean IsActive
        timestamp CreatedAt
        timestamp UpdatedAt
    }

    CompanyUsers {
        uuid CompanyUserId PK
        uuid CompanyId FK
        uuid UserId FK
        int Role
        boolean IsActive
        timestamp JoinedAt
        timestamp CreatedAt
        timestamp UpdatedAt
    }
```

---

## Phase 3 Core Tables

### 1. `Companies`
Represents an independent company tenant organization.
- `CompanyId` (`uuid`, PK, non-null) — Unique identifier.
- `CompanyName` (`varchar(200)`, non-null) — Display name of the business.
- `CompanyCode` (`varchar(50)`, non-null, UNIQUE) — Short unique alphanumeric code for tenant discovery/routing.
- `Status` (`integer`, non-null) — `1 = Active`, `2 = Suspended`.
- `CreatedAt` (`timestamptz`, non-null) — UTC creation timestamp.
- `UpdatedAt` (`timestamptz`, nullable) — UTC last update timestamp.

**Indexes:**
- `PK_Companies` on `CompanyId`
- `IX_Companies_CompanyCode` on `CompanyCode` (UNIQUE)

---

### 2. `Users`
ASP.NET Core Identity user account record.
- `UserId` (`uuid`, PK, non-null) — Unique user identifier.
- `FullName` (`varchar(150)`, non-null) — User's display name.
- `Email` (`varchar(256)`, non-null, UNIQUE) — Normalized email address used for credentials.
- `IsActive` (`boolean`, non-null, default `true`) — Account status flag.
- `CreatedAt` (`timestamptz`, non-null) — UTC creation timestamp.
- `UpdatedAt` (`timestamptz`, nullable) — UTC last update timestamp.

**Indexes:**
- `PK_Users` on `UserId`
- `IX_Users_Email` on `Email` (UNIQUE)

---

### 3. `CompanyUsers`
Associates users with company tenants and designates their authorization roles.
- `CompanyUserId` (`uuid`, PK, non-null) — Membership identifier.
- `CompanyId` (`uuid`, FK -> `Companies.CompanyId`, non-null) — Owning tenant.
- `UserId` (`uuid`, FK -> `Users.UserId`, non-null) — Associated user.
- `Role` (`integer`, non-null) — `1 = Admin`, `2 = Employee`.
- `IsActive` (`boolean`, non-null, default `true`) — Membership state.
- `JoinedAt` (`timestamptz`, non-null) — Timestamp when the user joined the company.
- `CreatedAt` (`timestamptz`, non-null) — UTC creation timestamp.
- `UpdatedAt` (`timestamptz`, nullable) — UTC last update timestamp.

**Indexes & Constraints:**
- `PK_CompanyUsers` on `CompanyUserId`
- `IX_CompanyUsers_CompanyId_UserId` on `(CompanyId, UserId)` (UNIQUE)
- `IX_CompanyUsers_UserId` on `UserId`
- Foreign Key `FK_CompanyUsers_Companies_CompanyId` -> `Companies(CompanyId)` (ON DELETE CASCADE)
- Foreign Key `FK_CompanyUsers_Users_UserId` -> `Users(UserId)` (ON DELETE CASCADE)

---

## Child Table Composite Key Architecture (Phase 5 & 6 Preparation)
To provide relational database-level guarantee against cross-tenant data corruption:
- `Leads` exposes a unique constraint on `(CompanyId, LeadId)`.
- `Messages`, `LeadComments`, and `LeadActivities` carry both `CompanyId` and `LeadId` columns and define composite foreign keys:
  `FOREIGN KEY (CompanyId, LeadId) REFERENCES Leads (CompanyId, LeadId)`
This guarantees PostgreSQL itself rejects any child record pointing to a lead in another company, even if application software bugs were introduced.

