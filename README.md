# Mini CRM — Multi-Tenant Enterprise Windows Desktop CRM

[![.NET 10 LTS](https://img.shields.io/badge/.NET-10.0%20LTS-512BD4?logo=dotnet)](https://dotnet.microsoft.com/)
[![Angular 22](https://img.shields.io/badge/Angular-22.2%20Standalone-DD0031?logo=angular)](https://angular.dev/)
[![Electron 45](https://img.shields.io/badge/Electron-45.2.3-47848F?logo=electron)](https://www.electronjs.org/)
[![PostgreSQL 18](https://img.shields.io/badge/PostgreSQL-18.0-4169E1?logo=postgresql)](https://www.postgresql.org/)
[![WhatsApp Cloud API](https://img.shields.io/badge/WhatsApp-Cloud%20API%20v22-25D366?logo=whatsapp)](https://developers.facebook.com/docs/whatsapp/cloud-api)
[![Tests Passing](https://img.shields.io/badge/Tests-108%2F108%20Passed-brightgreen)](file:///docs/SECURITY_AUDIT.md)

Mini CRM is an enterprise-grade, multi-tenant Windows desktop application built with **Angular 22 standalone** inside an **Electron 45.2.3** hardened shell, backed by an **ASP.NET Core 10 LTS** modular monolith, **PostgreSQL 18**, real-time **SignalR** synchronization, and native **Meta WhatsApp Business Cloud API** integration.

---

## 1. Architectural Highlights

- **Multi-Tenant Logical Isolation:** Tenant-scoped PostgreSQL schema enforced via EF Core Global Query Filters (`HasQueryFilter(e => e.CompanyId == _tenantContext.CurrentCompanyId)`), explicit command-level company verification, and partitioned SignalR company channels.
- **Real-Time Kanban Pipeline:** 6 canonical pipeline stages (`New`, `Contacted`, `Interested`, `Under Review`, `Won`, `Lost`) with drag-and-drop powered by `@angular/cdk/drag-drop` and SignalR live multi-client synchronization.
- **WhatsApp Cloud API Integration:** Durable inbound webhook inbox with HMAC-SHA256 signature verification (`CryptographicOperations.FixedTimeEquals`), automated customer lead provisioning, and 24-hour service conversation messaging.
- **Optimistic Concurrency Control:** Integer `Version` concurrency tokens prevent lost updates and race conditions during high-volume team collaboration; concurrent collisions return HTTP 409 Conflict.
- **Spreadsheet Security:** Export engine powered by ClosedXML with formula injection (DDE) sanitization, prefixing dangerous characters (`=`, `+`, `-`, `@`, `\t`, `\r`) with quote prefixes.
- **Hardened Desktop Security:** Electron configured with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, secure custom scheme (`app://minicrm`), strict CSP, and external link operating system interception.

---

## 2. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Desktop Client** | Electron 45.2.3, Windows NSIS Installer, ContextBridge IPC |
| **Frontend Framework** | Angular 22.2 (Standalone Components, Signals, Reactive Forms) |
| **Styling & Icons** | Tailwind CSS v4, Heroicons SVG |
| **Backend Framework** | ASP.NET Core 10.0 LTS (Modular Monolith, Minimal APIs) |
| **Persistence & ORM** | PostgreSQL 18-alpine, Entity Framework Core 10, Npgsql |
| **Real-Time Transport** | ASP.NET Core SignalR (WebSockets with SSE fallback) |
| **Authentication** | JWT (HMAC-SHA256, 15-min access tokens), Refresh Tokens (7-day, rotated), PBKDF2 password hashing |
| **Reporting / Export** | ClosedXML 0.105.1 with CSV/Excel Formula Sanitization |
| **Testing Engines** | xUnit, Moq, WebApplicationFactory, Vitest 5.0 |

---

## 3. Repository Structure

```
mini-CRM/
├── backend/                             # .NET 10 LTS Modular Monolith
│   ├── MiniCRM.slnx                     # Solution File
│   ├── src/
│   │   ├── MiniCRM.Domain/              # Pure Domain Entities, Enums & Interfaces
│   │   ├── MiniCRM.Application/         # DTOs, Validation Models & Service Interfaces
│   │   ├── MiniCRM.Infrastructure/      # EF Core DbContext, PostgreSQL Migrations, Services
│   │   └── MiniCRM.Api/                 # Minimal API Endpoints, SignalR Hubs & Auth Policies
│   └── tests/
│       ├── MiniCRM.UnitTests/           # Unit Tests (53 Tests)
│       └── MiniCRM.IntegrationTests/    # Concurrency, Security & Webhook Tests (17 Tests)
├── desktop-app/                         # Electron 45 + Angular 22 Client
│   ├── electron/                        # Hardened Electron Main & Preload Bridge
│   ├── src/app/                         # Angular Standalone Architecture
│   │   ├── core/                        # Auth, Leads, Dashboard, SignalR Services & Guards
│   │   ├── features/                    # Login, Dashboard, Leads, Kanban, Employees, Platform
│   │   └── shared/                      # Shell, Header, Navigation & UI Components
│   └── release/                         # Packaged Windows Executable & NSIS Installer
├── infrastructure/                      # Deployment & Disaster Recovery
│   ├── Dockerfile.api                   # Multi-stage ASP.NET Core 10 Production Dockerfile
│   ├── docker-compose.yml               # PostgreSQL 18 & API Stack
│   └── backup_restore_drill.ps1         # Disaster Recovery Automated Drill Script
└── docs/                                # Technical Documentation & Verification Reports
    ├── SECURITY_AUDIT.md                # Comprehensive Security & Threat Model Report
    ├── MANUAL_TESTING_GUIDE.md          # Windows Manual Testing Checklist
    ├── BACKUP_RESTORE_DRILL.md          # PostgreSQL Disaster Recovery SOP
    └── DEVELOPMENT_PROGRESS.md          # Detailed 11-Phase Implementation Ledger
```

---

## 4. Default Seed Credentials

Upon initial launch against an empty database, the system seeds the following operational roles:

| Role | Email | Password | Scope |
| :--- | :--- | :--- | :--- |
| **Platform Owner** | `platform.owner@minicrm.local` | local default in `DataSeeder.cs` | Global company provisioning (`/platform/companies`) |
| **Company Admin** | `admin@acme.com` | `Admin@Password123!` | Acme Corp company admin (Team, WhatsApp, Exports) |
| **Employee** | `employee@acme.com` | `Employee@Password123!` | Acme Corp sales agent (Leads, Kanban, Comments) |

These are local test accounts only. Outside Development, set the Platform Owner with `PlatformOwner__Email` and
`PlatformOwner__Password`; nothing is seeded by default.

**Passwords:** everyone can change their own with the key button in the header. Company Admins reset team members on
the Employees page, and the Platform Owner resets company admins on the Companies page. A forgotten Platform Owner
password can only be reset on the server:

```bash
docker exec -it minicrm-api dotnet MiniCRM.Api.dll reset-platform-owner
```

---

## 5. Quickstart Guide (Local Development)

### Prerequisites
- Windows 10/11 (x64)
- [.NET 10.0 SDK](https://dotnet.microsoft.com/download)
- [Node.js 22 LTS or 24](https://nodejs.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### Step 1: Start PostgreSQL Infrastructure
```powershell
cd infrastructure
docker-compose up -d postgres
```
PostgreSQL initializes on `localhost:5432` (`minicrm_db`, user: `minicrm_user`, pass: `minicrm_password`).

### Step 2: Run Backend Monolith API
```powershell
cd backend/src/MiniCRM.Api
dotnet run
```
The API starts on `http://localhost:5000`. Database migrations and data seeders execute automatically.

### Step 3: Run Desktop App in Development Mode
```powershell
cd desktop-app
npm install
npm run dev
```
Launches Angular Dev Server on `http://localhost:4200` with hot-module reload and connects Electron with DevTools enabled.

---

## 6. Windows Desktop Executable & Packaging

The application includes automated Electron Builder configuration to generate a standalone Windows NSIS installer:

```powershell
cd desktop-app
npm run pack:exe
```

### Generated Artifacts:
- **NSIS Installer:** `desktop-app/release/Mini CRM-Setup-0.1.0.exe` (~131 MB)
  - Features configurable installation path, desktop icon creation, and Start Menu shortcuts.
- **Unpacked Portable Directory:** `desktop-app/release/win-unpacked/Mini CRM.exe`
  - Ready for enterprise portable execution without elevation.

---

## 7. Production Docker Deployment

Deploy the entire backend monolith alongside PostgreSQL via Docker Compose:

```powershell
cd infrastructure
docker-compose up -d --build
```

### Services Started:
- `minicrm-postgres`: PostgreSQL 18-alpine with persistent data volume `postgres_data`.
- `minicrm-api`: ASP.NET Core 10 LTS Alpine container listening on `http://localhost:5000`.

---

## 8. Verification & Test Suite Execution

All test suites run fully automated in CI/CD or local developer shells:

```powershell
# 1. Run full backend test suite (Unit + Integration Tests)
dotnet test backend/MiniCRM.slnx

# 2. Run frontend unit test suites (Vitest)
npm --prefix desktop-app test

# 3. Run production build compilation
npm --prefix desktop-app run build

# 4. Run disaster recovery backup drill
cd infrastructure
.\backup_restore_drill.ps1
```

### Test Coverage Results:
- **Backend Tests:** **70/70 Passed** (53 Unit Tests + 17 Integration Tests, 0 Failed).
- **Frontend Tests:** **38/38 Passed** across 10 component and service test suites.
- **Production Build:** Angular compilation (12 chunks) + Electron TypeScript compilation (0 errors).

---

## 9. Comprehensive Documentation Index

- [SECURITY_AUDIT.md](file:///docs/SECURITY_AUDIT.md) — Multi-tenant query isolation, PBKDF2, JWT rotation, HMAC webhook security, XSS audit, and Electron shell isolation.
- [MANUAL_TESTING_GUIDE.md](file:///docs/MANUAL_TESTING_GUIDE.md) — 7-scenario manual test walkthrough on Windows.
- [BACKUP_RESTORE_DRILL.md](file:///docs/BACKUP_RESTORE_DRILL.md) — Disaster recovery runbook, RTO/RPO metrics, and emergency restore procedures.
- [DEVELOPMENT_PROGRESS.md](file:///docs/DEVELOPMENT_PROGRESS.md) — Complete 11-phase development ledger and architectural decisions.
- [WHATSAPP_INTEGRATION_POC.md](file:///docs/WHATSAPP_INTEGRATION_POC.md) — Meta WhatsApp Cloud API architectural design and webhook testing guide.

---

## 10. License

Proprietary enterprise software developed for Mini CRM Enterprise Systems.
