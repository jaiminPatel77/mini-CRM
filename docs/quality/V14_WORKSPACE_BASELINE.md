# V14 Workspace Baseline & Environment Inventory

**Date / Timestamp**: 2026-11-15T23:22:00+05:30  
**Working Branch**: `v14-qa-review` (Branched from `main` @ `c083bc9`)  
**Parent Commit**: `c083bc9 docs(v12): document V12 exact visual parity implementation and sign-off`  

---

## 1. Workspace Dirty & Modified Files Inventory

All existing modifications from V13 implementation have been preserved and verified on disk:

### A. Tracked Modified Files (34 files):
1. `backend/src/MiniCRM.Api/Endpoints/CompanyEndpoints.cs` — Added `GET /api/v1/company/capacity` endpoint.
2. `backend/src/MiniCRM.Api/Endpoints/PlatformEndpoints.cs` — Added `GET/PUT /api/v1/platform/companies/{id}/user-limits`.
3. `backend/src/MiniCRM.Api/Program.cs` — Mapped Announcement & Notification endpoints.
4. `backend/src/MiniCRM.Api/Services/CrmNotificationService.cs` — Implemented `AnnouncementPublished` SignalR dispatch.
5. `backend/src/MiniCRM.Application/Common/Interfaces/ICompanyService.cs` — Added limits and capacity signatures.
6. `backend/src/MiniCRM.Application/Common/Interfaces/ICrmHubClient.cs` — Added SignalR contract for announcements.
7. `backend/src/MiniCRM.Application/Common/Interfaces/ICrmNotificationService.cs` — Added notification publish signatures.
8. `backend/src/MiniCRM.Application/Companies/Models/CompanyModels.cs` — Added `CompanyUserLimitsDto`, `UpdateCompanyUserLimitsRequest`, `CompanyCapacityDto`.
9. `backend/src/MiniCRM.Infrastructure/Data/DataSeeder.cs` — Seeded default user limits and welcome announcement.
10. `backend/src/MiniCRM.Infrastructure/Data/Migrations/MiniCrmDbContextModelSnapshot.cs` — Updated snapshot for V13 schema.
11. `backend/src/MiniCRM.Infrastructure/Data/MiniCrmDbContext.cs` — Registered entities, sets, and tenant query filters.
12. `backend/src/MiniCRM.Infrastructure/DependencyInjection.cs` — Registered `IAnnouncementService` and `AnnouncementService`.
13. `backend/src/MiniCRM.Infrastructure/Services/CompanyService.cs` — Implemented limits and capacity calculations.
14. `backend/src/MiniCRM.Infrastructure/Services/EmployeeService.cs` — Enforced capacity guards and sole active Admin protection.
15. `backend/src/MiniCRM.Infrastructure/Services/NoOpCrmNotificationService.cs` — Updated no-op notification implementation.
16. `backend/tests/MiniCRM.IntegrationTests/*.cs` (8 test suites) — Updated JSON enum serializer in integration tests.
17. `desktop-app/src/app/app.routes.ts` — Registered `/platform/announcements` route.
18. `desktop-app/src/app/core/models/notification.models.ts` — Added models for announcements, user limits, and capacity.
19. `desktop-app/src/app/core/services/company-employee.service.ts` — Added `getCapacity()` method.
20. `desktop-app/src/app/core/services/platform.service.ts` — Added `getUserLimits()` and `updateUserLimits()`.
21. `desktop-app/src/app/core/services/signalr.service.ts` — Added `AnnouncementPublished` listener and stream.
22. `desktop-app/src/app/features/dashboard/admin-dashboard/admin-dashboard.component.ts` — Replaced static trends with `--`.
23. `desktop-app/src/app/features/dashboard/platform-dashboard/platform-dashboard.component.ts` — Removed fallbacks, mock arrays, and static metrics.
24. `desktop-app/src/app/features/employees/employees.component.ts` — Added Seat Capacity bar and limit alerts.
25. `desktop-app/src/app/features/platform/platform-companies.component.ts` — Added user limits inputs and management modal.
26. `desktop-app/src/app/shared/components/shell/shell.component.ts` — Added notification bell flyout, unread counter badge, and view modal.

### B. Untracked Files:
- Backend: `AnnouncementEndpoints.cs`, `NotificationEndpoints.cs`, `AnnouncementService.cs`, `IAnnouncementService.cs`, `Announcement.cs`, `AnnouncementCompanyTarget.cs`, `CompanyUserLimits.cs`, `UserNotification.cs`, and configurations.
- Tests: `AnnouncementServiceTests.cs`, `CompanyUserLimitsTests.cs`.
- Frontend: `desktop-app/src/app/core/services/notification.service.ts`, `desktop-app/src/app/features/platform/announcements/`.
- Docs: Quality reports under `docs/quality/`.

---

## 2. Environment & Execution Capability Matrix

| Component | Capability / Target | Status | Verification Tool |
|---|---|---|---|
| **OS & Host** | Windows 10/11 x64, PowerShell 7 | Available | Terminal execution |
| **Backend Runtime** | .NET 10 SDK (`10.0.100`) | Running (`http://localhost:5000`) | ASP.NET Core Kestrel Host |
| **Frontend Runtime** | Node.js 22, Angular 19/20, TailwindCSS v4 | Running (`http://localhost:4200`) | Angular CLI Dev Server |
| **Browser GUI Driver** | Google Chrome via Chrome DevTools Protocol | Available & Verified | Subagent `2d990feb-3c12-4eb3-93d2-43ded7909a20` |
| **Database Engine** | Development SQLite `test_gui_crm.db` / PostgreSQL Local 5432 | Available & Active | EF Core multi-provider |
| **Packaged Electron** | `desktop-app/dist-electron` | Build verified (`build:electron`) | TypeScript Electron compiler |
| **Meta Cloud API** | Live WhatsApp Webhook Endpoint | Simulated payloads verified; Live Meta Cloud API BLOCKED (no production credentials) | Simulated unit & integration tests |

---

## 3. Safety & Gate A Confirmation

- **Working Branch**: Dedicated `v14-qa-review` created to isolate V14 review from `main`.
- **Files Saved**: All buffers verified on physical disk.
- **Git Push Permission**: No remote push or destructive git actions will be initiated without explicit user authorization.
- **Gate A Passed**: All work preserved, safe working branch active, filesystem baseline documented.

