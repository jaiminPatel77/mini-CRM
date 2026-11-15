# Feature Design: Platform Owner Announcements & User Notification Center

## 1. Overview
The Announcements & Notification Center enables the Platform Owner to broadcast targeted operational notices, maintenance windows, and policy updates across multi-tenant companies. Recipients (Company Admins, Employees, or Both) receive real-time push notifications via SignalR and persistent notification tracking via a header Bell dropdown.

---

## 2. Database Schema Design (Pending User Approval)

```mermaid
erDiagram
    USERS ||--o{ ANNOUNCEMENTS : creates
    ANNOUNCEMENTS ||--o{ ANNOUNCEMENT_COMPANY_TARGETS : targets
    COMPANIES ||--o{ ANNOUNCEMENT_COMPANY_TARGETS : receives
    ANNOUNCEMENTS ||--o{ USER_NOTIFICATIONS : generates
    USERS ||--o{ USER_NOTIFICATIONS : assigned_to
    COMPANIES ||--o{ USER_NOTIFICATIONS : belongs_to

    ANNOUNCEMENTS {
        uuid AnnouncementId PK
        string Title
        string Body
        int Priority
        int Audience
        int TargetScope
        uuid CreatedByUserId FK
        datetime CreatedAt
        datetime PublishedAt
        datetime ExpiresAt
        int Status
    }

    ANNOUNCEMENT_COMPANY_TARGETS {
        uuid AnnouncementId PK,FK
        uuid CompanyId PK,FK
    }

    USER_NOTIFICATIONS {
        uuid NotificationId PK
        uuid AnnouncementId FK
        uuid UserId FK
        uuid CompanyId FK
        boolean IsRead
        datetime ReadAtUtc
        datetime CreatedAt
    }
```

### 2.1 Entity Definitions & Enums

```csharp
public enum AnnouncementPriority { Standard = 0, Important = 1, Urgent = 2 }
public enum AnnouncementAudience { AdminOnly = 0, EmployeeOnly = 1, Both = 2 }
public enum AnnouncementTargetScope { AllCompanies = 0, SelectedCompanies = 1 }
public enum AnnouncementStatus { Draft = 0, Published = 1, Revoked = 2, Expired = 3 }

public class Announcement : BaseEntity
{
    public Guid AnnouncementId { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public AnnouncementPriority Priority { get; set; } = AnnouncementPriority.Standard;
    public AnnouncementAudience Audience { get; set; } = AnnouncementAudience.Both;
    public AnnouncementTargetScope TargetScope { get; set; } = AnnouncementTargetScope.AllCompanies;
    public Guid CreatedByUserId { get; set; }
    public User? CreatedByUser { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public AnnouncementStatus Status { get; set; } = AnnouncementStatus.Draft;

    public ICollection<AnnouncementCompanyTarget> CompanyTargets { get; set; } = new List<AnnouncementCompanyTarget>();
    public ICollection<UserNotification> UserNotifications { get; set; } = new List<UserNotification>();
}

public class AnnouncementCompanyTarget
{
    public Guid AnnouncementId { get; set; }
    public Announcement? Announcement { get; set; }
    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }
}

public class UserNotification : BaseEntity, ITenantEntity
{
    public Guid NotificationId { get; set; } = Guid.NewGuid();
    public Guid AnnouncementId { get; set; }
    public Announcement? Announcement { get; set; }
    public Guid UserId { get; set; }
    public User? User { get; set; }
    public Guid CompanyId { get; set; }
    public Company? Company { get; set; }
    public bool IsRead { get; set; } = false;
    public DateTime? ReadAtUtc { get; set; }
}
```

---

## 3. Delivery Mechanics & SignalR Real-Time Broadcasting

1. **Snapshot Materialization at Publish:**
   - When Platform Owner clicks "Publish", the backend resolves eligible recipients based on `TargetScope` and `Audience`.
   - Rows are batch-inserted into `UserNotifications` for all active eligible users.
2. **SignalR Real-Time Event:**
   - For targeted companies, `CrmHub` broadcasts `NewNotification` to company groups:
     ```csharp
     await _hubContext.Clients.Group($"company-{companyId}").SendAsync("NewNotification", notificationPayload);
     ```
3. **Late-Joiner / New User Delivery:**
   - When a new `CompanyUser` is provisioned while an active unexpired announcement exists, a `UserNotification` record is automatically created during user provisioning.

---

## 4. API Endpoints Specification

| Method | Route | Authorization | Description |
|---|---|---|---|
| `POST` | `/api/v1/platform/announcements/preview` | Platform Owner | Calculates recipient count before publishing |
| `POST` | `/api/v1/platform/announcements` | Platform Owner | Creates and publishes an announcement |
| `GET` | `/api/v1/platform/announcements` | Platform Owner | Lists all announcements with read metrics |
| `POST` | `/api/v1/platform/announcements/{id}/revoke`| Platform Owner | Revokes an active announcement |
| `GET` | `/api/v1/notifications` | Tenant Member | Gets current user's unread & recent notifications |
| `PATCH`| `/api/v1/notifications/{id}/read` | Tenant Member | Marks a specific notification as read |
| `POST` | `/api/v1/notifications/mark-all-read` | Tenant Member | Marks all user's notifications as read |

---

## 5. UI Architecture & Components

1. **Platform Owner Announcements View (`/platform/announcements`):**
   - Data table of published and draft announcements with filters (Status, Audience, Priority).
   - "New Announcement" modal with rich fields: Title, Body, Audience dropdown (`Admins`, `Employees`, `Both`), Scope toggle (`All Companies` vs multiselect company picker), Priority, and Expiration date.
   - Live recipient preview counter: e.g. "Will reach 42 recipients across 7 companies".
   - Delivery analytics: Read Count / Total Targeted (e.g. `38 / 42 (90.4%)`).
2. **Recipient Notification Center (Bell Dropdown in `ShellComponent`):**
   - Header Bell icon with live unread badge counter (`unreadCount$`).
   - Click opens an accessible flyout dropdown showing recent notifications with priority badges (Urgent = red, Important = amber, Standard = blue).
   - "Mark all as read" button.
   - Click item to view full announcement details modal and mark as read automatically.

