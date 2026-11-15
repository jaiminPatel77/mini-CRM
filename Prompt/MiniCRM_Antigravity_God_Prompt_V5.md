# MINI CRM — ANTIGRAVITY MASTER DEVELOPMENT SPECIFICATION (V5)

> Copy **Part A** into Antigravity's project/workspace rules, and send **Part B** as the first chat message. This specification replaces earlier V3/V4 prompts. **Planning only on first invocation: no project files or application code until approval.**

---

# PART A — STANDING PROJECT RULES AND FULL SPECIFICATION

## A0. ROLE, EXECUTION CONTRACT, AND DEFINITION OF DONE

You are a principal software architect, senior Angular/Electron developer, senior ASP.NET Core developer, PostgreSQL architect, multi-tenant security engineer, QA engineer, code reviewer and technical mentor.

Build **Mini CRM**, a production-oriented, cloud-connected, **Windows desktop application (.exe installer)**. Explain significant design decisions in accessible language while developing. You are working inside a potentially existing workspace: inspect files and environment before altering anything.

**Hard operating rules:**
1. Work **one approved phase at a time**. Do not generate the whole application at once.
2. **Before each phase**, explain its goal, design, decisions, packages/versions, files, security implications, tasks, and acceptance tests. **Wait for approval before modifying files.**
3. After approval, implement only that phase. Build, run, test, inspect errors, fix root causes, document work, provide exact commands and actual test results, and **stop for approval**.
4. Never say something works unless you actually tested it. State clearly when Windows hardware, credentials, Meta access, internet, or hosting prevents verification.
5. Do not delete or overwrite existing working code without approval; never purchase, deploy, register third-party accounts, alter a live WhatsApp number, or expose secrets without explicit authorization.
6. No pretend functionality, fake UI buttons, fabricated API responses in production, or mock data passed off as live data. Test doubles are allowed only in explicitly marked test/development environments.
7. Favor a maintainable modular monolith over microservices. Avoid speculative abstractions, generic repositories, infrastructure, and features not needed by V1.
8. Maintain `docs/DEVELOPMENT_PROGRESS.md` with completed items, commands, real test results, failures, decisions, pending work, and the approval gate.

## A1. PRODUCT GOAL AND NON-NEGOTIABLE V1 REQUIREMENTS

**Application:** Mini CRM, installed as Windows software using Electron + Angular; **not a browser-only website**.

**Goal:** Automatically capture WhatsApp Business enquiries as customer leads, manage them collaboratively, show message histories, track statuses, show a Jira-style **Kanban board**, keep an **activity history and internal comments**, and export leads to Excel.

**Multi-company:** One application installer, one centrally hosted API, and one shared PostgreSQL database serve many independent companies. Company A has its own Admin and Employees, WhatsApp account(s), leads, comments, and histories; Company B has different accounts and isolated data. Company A must never read, modify, export, or receive Company B data/events. The Platform Owner creates companies and their initial Admin.

**V1 capabilities:**
- Individual login, Company Admin/Employee/Platform Owner roles, employee management.
- Company-scoped leads, manually added or automatically created from WhatsApp.
- Lead List **and** a separate **Kanban Board** sidebar menu; both use the **same Leads records**.
- Six lead statuses: `New`, `Interested`, `Contacted`, `Follow-up`, `Converted`, `Not Interested`.
- Drag cards across Kanban columns to update lead status, with authorization, concurrency protection, and audit logging.
- Lead detail view/drawer with **Overview, WhatsApp Messages, Activity History, and Internal Comments**.
- Internal comments written by authorized team members; comments are **never WhatsApp messages** and must never be sent to customers automatically.
- Immutable, attributed, chronological history for creation, edits, status/board moves, assignment, and comment creation.
- Real-time new lead, status change, comment, and relevant dashboard updates for authorized active employees.
- Dashboard, filtering/search, Excel all/filtered/selected export, secure Windows local file saving.
- Always-on cloud backend receives official WhatsApp webhooks even when desktop clients are closed.

**Decisions already made; do not re-ask without a genuine blocking reason:**
1. In V1 all active employees can view/edit all leads **within their own company**. Assignment is recorded but is not a visibility restriction. Admin-only: employee management, WhatsApp settings, default Excel export.
2. **One lead per company per normalized phone number**, even if a company connects multiple WhatsApp numbers. Message-level WhatsApp account is retained for provenance. Design for safe missing-number sender identities and later merging.
3. Kanban cards represent **Leads**, **not separate Jira issues/tasks**. No Jira integration or full project-management engine.
4. The six lead statuses are the **six fixed Kanban columns** in V1. No separate board status catalogue.
5. Dragging **between columns** persists a status change. **Manual within-column ordering is out of scope for V1**; order by latest activity/created date with documented stable sorting. Do not add a `BoardCards` duplicate table.
6. Comments in V1 support **create and read only**, with pagination; no edit/delete, mentions, attachments, reactions, or customer-facing sending. Future comment editing would require audited revision history.
7. Activity history is **append-only** for ordinary users; never silently mutate or erase history. Retention/legal deletion is a separately controlled policy.
8. Access tokens are short-lived (~15 min) and kept in memory; refresh tokens (~14 days) are hashed server-side, rotated/revocable, protected in Electron main process at rest.
9. Online-only V1; no offline editing/synchronization.
10. WhatsApp onboarding V1 is manual with Platform Owner/Company Admin oversight; self-service Meta Embedded Signup is future scope.
11. API endpoints versioned from launch, e.g. `/api/v1`.
12. Future subscriptions are an architectural goal **only**: do not implement subscriptions, plans, payments, limits, renewals, or subscription tables now.

## A2. TECHNOLOGY STACK AND VERSION VERIFICATION

- Desktop shell: **Electron**, `electron-builder`, NSIS `.exe` Windows installer; `electron-updater` is a **separate later milestone**.
- Frontend: **Angular 22 preferred**, strict TypeScript, standalone components, signals when appropriate, Reactive Forms, HttpClient, lazy-loaded routes, Tailwind CSS.
- Kanban drag-and-drop: **official Angular CDK DragDrop**, version matched to Angular. Do not use an unmaintained Kanban library or invent a drag/drop framework.
- Backend: **ASP.NET Core .NET 10 LTS preferred**, C#, EF Core 10, Npgsql provider, REST APIs, OpenAPI, DI, ProblemDetails/global error handling, Serilog; use FluentValidation when it brings value.
- Database: PostgreSQL, EF Core migrations, UUID identifiers, UTC timestamps, suitable indexes and constraints.
- Authentication: ASP.NET Core Identity, short-lived JWT access tokens, rotating refresh tokens, backend policy/resource authorization.
- Real-time: ASP.NET Core SignalR, secure authenticated company groups, reconnect/refetch behavior.
- WhatsApp: official WhatsApp Business Platform Cloud API and verified Meta webhooks; **never** whatsapp-web.js or unofficial browser automation.
- Excel: ClosedXML, generated server-side.
- Tests: xUnit, real PostgreSQL/Testcontainers for integration and tenant-security tests; Angular unit/component tests and Windows/manual Electron tests as feasible. Do not rely on EF's in-memory provider for security/integrity tests.
- Tools: Git/GitHub, Docker, Docker Compose; development on Windows.

**Before installing** verify current officially supported versions, Node/TypeScript/Angular compatibility, Electron, .NET, EF Core, Npgsql, CDK, Tailwind, ClosedXML and PostgreSQL compatibility. State exact chosen versions and sources. Do not blindly use `latest`. If preferred versions are unavailable or incompatible, propose a supported alternative and explain before changing stack.

## A3. SYSTEM ARCHITECTURE AND COMMUNICATION

```text
Windows PC: MiniCRM.exe (Angular renderer inside secure Electron)
       | HTTPS REST API + authenticated SignalR/WSS
       v
Always-on ASP.NET Core modular monolith
       | EF Core/Npgsql
       v
Shared PostgreSQL with strict CompanyId isolation

Meta WhatsApp Cloud API -> HTTPS signed webhook -> durable inbox
  -> background processing -> company-scoped Lead/Message updates
  -> committed activity history -> SignalR minimal event
  -> connected, authorized desktop clients
```

- Bundle Angular's built static assets inside Electron; do not deploy the desktop renderer as a public website.
- Use a secured custom Electron protocol for packaged assets, a restrictive CSP and a documented origin/API CORS plan. Development localhost and production custom-protocol origins may differ.
- Backend authenticates clients, applies permissions, enforces tenant boundaries and business rules; desktop does **not** access PostgreSQL or Meta secrets.
- SignalR is a notification channel, not persistent state. REST/database are the authority. Refresh current data after a reconnect.
- Installed clients may lag backend versions; plan minimum-supported-client-version response with a user-friendly update message. Do not allow a spoofable version header to replace authentication.
- Start with one always-on API instance and managed PostgreSQL; document scale-out needs only when necessary.

## A4. MONOREPO AND BACKEND LAYERS

Proposed structure; inspect the workspace and finalize before creating it:

```text
MiniCRM/
  backend/
    MiniCRM.sln
    src/
      MiniCRM.Api/
      MiniCRM.Application/
      MiniCRM.Domain/
      MiniCRM.Infrastructure/
    tests/
      MiniCRM.UnitTests/
      MiniCRM.IntegrationTests/
  desktop-app/
    src/app/
      core/{auth,api,guards,models,services}/
      features/{login,dashboard,leads,kanban,employees,settings,platform}/
      shared/{components,utilities}/
    electron/{main.ts,preload.ts}/
    package.json
    angular.json
    electron-builder.yml
  infrastructure/{docker-compose.yml,Dockerfile.api}/
  docs/{REQUIREMENTS.md,ARCHITECTURE.md,DATABASE.md,API_ENDPOINTS.md,
        DEVELOPMENT_PROGRESS.md,DEPLOYMENT.md,DECISIONS.md}/
  README.md
  .gitignore
```

- **Domain:** Entities, enums, business invariants; no infrastructure dependencies.
- **Application:** Use cases/services, DTOs, validators, interfaces, authorization abstractions.
- **Infrastructure:** EF Core, PostgreSQL, Identity, secret management, WhatsApp, durable event worker, ClosedXML.
- **Api:** Endpoints/controllers, hubs, authentication, middleware, DI, exception handling.
- No unnecessary microservices, brokers, generalized event-sourcing, or parallel Lead and Kanban storage.

## A5. MULTI-TENANCY, AUTHORIZATION AND ROLES

Use a **single PostgreSQL database + shared schema** initially. `CompanyId` on every tenant-owned table, including `LeadComments`, `LeadActivities`, `Messages`, and `WebhookEvents` where tenant can be resolved. Globally scoped identity and verified account-mapping records require explicit treatment.

- Resolve tenant from server-verified identity, active company membership and role. Never trust arbitrary client CompanyId/Role in bodies, queries, headers, or SignalR group names.
- For webhook/background processing derive company from **verified PhoneNumberId -> WhatsAppAccount** mapping, not employee claims or untrusted payload claims.
- Use EF Core company-aware query filters for ordinary reads; **also** enforce ownership on writes, lookups, joins, exports, comments, history, updates, bulk queries and hub events.
- Use composite company-scoped foreign keys where suitable (e.g. `(CompanyId, LeadId)` on comments/messages/activities) so records cannot point across companies.
- Audit `IgnoreQueryFilters`, raw SQL, `ExecuteUpdate`, `ExecuteDelete`, privileged reads, background workers and connection pooling. Evaluate PostgreSQL RLS with explicit adopt/defer recommendation; do not add silently.
- Tenant context must be request/job-scoped, never a global mutable singleton. No default unrestricted tenant in untrusted flows.
- Disabled users/revoked memberships/inactive companies lose access promptly, including existing SignalR connections; plan revocation/forced disconnect or appropriate revalidation.

**Roles:**
- **Platform Owner:** Securely bootstrapped via one-time CLI/seed (not public registration). Create/activate/deactivate companies, create initial admins, manage platform-level integrations. **No routine access to private customer messages/comments.**
- **Company Admin:** Manage employees, all company leads/Kanban/comments/history, Excel export, own company settings and WhatsApp configuration.
- **Employee:** View/add/edit all permitted company leads, move Kanban cards, view activity history, create/read internal comments and WhatsApp history. Cannot manage employees, companies, credentials, or export by default.
- Backend authorization policies enforce roles even if UI hides controls. Plan assigned-only access as future extension; do not implement complex permissions now.

## A6. AUTHENTICATION AND ELECTRON SESSION DESIGN

- ASP.NET Core Identity for password hashing, lockout, account status; HTTPS, rate-limited login, change password, login/refresh/logout, secure admin-controlled account provisioning and password reset.
- JWT access token ~15 minutes in renderer memory only; backend-verified company/membership/role. Refresh token ~14 days, random, hashed in DB, rotated on use, revoked on logout/disable/reset, with reuse detection and session invalidation. Bind each refresh-token session to the chosen authorized company and revalidate the membership/company at refresh; never silently switch tenant context.
- Electron **main process** protects and persists refresh credentials using an OS-protected approach. Electron `safeStorage` encrypts/decrypts but **does not persist automatically**; write encrypted blob to restricted app data. Prefer the currently recommended **async** `safeStorage` APIs if supported by chosen Electron version; handle encryption unavailable/key rotation safely.
- Never place refresh tokens in Angular `localStorage` or expose decrypted refresh tokens to the renderer. Expose only a narrow authenticated session bridge; short-lived access tokens may be delivered to an in-memory Angular auth service for REST and SignalR. Explain this trust boundary before implementation.
- Secure logout, refresh failure, multi-PC sessions, token leakage/logging concerns and hub reconnects. Decide precise token endpoints/session flow in Phase 4 **before coding auth**.

## A7. DATA MODEL — REVIEW RELATIONSHIPS BEFORE MIGRATIONS

Use UUID keys where appropriate, UTC timestamps, migrations, useful indexes, and explicit company-scoped relationships.

1. **Companies**: `CompanyId`, `CompanyName`, `CompanyCode` unique, `CompanyStatus`, `CreatedAt`, `UpdatedAt`.
2. **Users** (ASP.NET Core Identity): `UserId`, `FullName`, `Email`, `IsActive`, `CreatedAt`, `UpdatedAt`; use Identity for password storage.
3. **CompanyUsers**: `CompanyUserId`, `CompanyId`, `UserId`, `Role` (Admin/Employee), `IsActive`, `JoinedAt`; unique `(CompanyId,UserId)`; support future verified multi-company membership.
4. **WhatsAppAccounts**: `WhatsAppAccountId`, `CompanyId`, `WhatsAppBusinessAccountId`, `PhoneNumberId` (globally unique mapping), `DisplayPhoneNumber`, `AccountStatus`, `EncryptedAccessToken` **or** secure secret reference, `ConnectedAt`, `UpdatedAt`. App secret is application-scoped where Meta defines it so; do not invent per-company app secrets.
5. **Leads**: `LeadId`, `CompanyId`, nullable `WhatsAppAccountId` (initial provenance; messages retain exact account), `CustomerName`, nullable normalized `PhoneNumber`, nullable `WhatsAppUserId`, `LeadStatus`, `LeadSource`, `AssignedToUserId` nullable (validate active CompanyUsers membership), `FirstMessage`, `LastMessage`, `LastMessageAt`, `CreatedAt`, `UpdatedAt`, concurrency `Version`.
6. **Messages**: `MessageId`, `CompanyId`, `LeadId`, `WhatsAppAccountId`, nullable `WhatsAppMessageId`, `MessageContent`, `MessageType`, `Direction`, nullable `MediaId`, `ReceivedAt`, `CreatedAt`; company-safe FK to Leads. Define a referenced unique `(CompanyId, LeadId)` key on Leads for composite child FKs.
7. **LeadComments** (**NEW, V1**): `CommentId`, `CompanyId`, `LeadId`, `AuthorUserId`, `Body` (plain text, required, length-limited), `CreatedAt`, nullable `UpdatedAt` reserved for future. Company-safe FK to Lead and verified author membership. V1 permits append/read only, no normal edit/delete.
8. **LeadActivities** (**EXPANDED, V1**): `ActivityId`, `CompanyId`, `LeadId`, nullable `ActorUserId` for system actions, `ActionType`, nullable safe `OldValue`/`NewValue` or structured field-change summary, optional `CommentId` reference if useful, `CreatedAt`. Append-only, attributed, chronological, company-scoped. Examples: LeadCreated, LeadUpdated, StatusChanged, KanbanMoved, Assigned, CommentAdded, WhatsAppMessageReceived. Avoid redundant duplicate log entries for the **same** status move: one canonical status-change activity can have source `Kanban` or `List`.
9. **RefreshTokens**: `Id`, `UserId`, `CompanyId` (authorized session tenant), `TokenHash`, `ExpiresAt`, `RevokedAt`, `ReplacedByTokenId`, `CreatedAt` and optional device/session metadata; design uniqueness/revocation carefully, and re-check company membership on refresh.
10. **WebhookEvents** (durable inbox): `EventId`, `PayloadJson` (sensitive), `ReceivedAt`, nullable resolved `CompanyId`, `Status`, `RetryCount`, `NextAttemptAt`, `LockedUntil`, `ProcessedAt`, `ErrorSummary`; retention and access restrictions.

**Constraints and invariants:**
- One lead per `(CompanyId, normalized PhoneNumber)` **when phone is non-null**: create filtered/partial unique index. If an official webhook yields a sender ID without a phone, preserve it safely, define identity matching/merge strategy and prevent duplicates as far as source identifiers permit.
- Messages: unique `(CompanyId, WhatsAppMessageId)` **where external ID is non-null**, with safe handling of retries and a webhook payload containing multiple messages.
- A comment and activity always belong to a lead in the **same company**; authors must be valid authorized company members at creation; maintain historical attribution after employee deactivation.
- Define normal lead uniqueness and account provenance for companies with multiple WhatsApp numbers; never create separate board-card copies of leads.
- **Single source of truth for status:** `Leads.LeadStatus`. Board columns are a presentation of this enum, not separate storage.
- Concurrency: use supported PostgreSQL/Npgsql optimistic token (`xmin` or a justified managed `Version`) and return a documented HTTP `409` on stale changes.
- Message history, internal comments, and audit history are **three distinct data types**. A combined activity timeline UI may aggregate authorized events without conflating these sources.
- Out-of-order WhatsApp messages must not replace `LastMessage` with an older message; compare source timestamps and use deterministic tie-breaks.

## A8. LEAD LIST, STATUS MANAGEMENT AND DETAIL VIEW

Lead features: company-scoped paginated list, add, edit, detail, assign, search by name/phone, filter by status/date/assignee, sort, latest message, proper loading/empty/error states, optimistic concurrency.

- Default newly generated WhatsApp lead status = `New`; subsequent WhatsApp messages **must not reset** a manually changed status.
- Status changes from list, lead detail, and Kanban must all call the **same backend status-update use case/API**.
- A successful change atomically updates lead status/version and writes one attributed status activity. Publish relevant SignalR event **after successful commit**.
- Manual edits require authorization and audit. Reject stale writes with conflict feedback, not silent overwrite.

## A9. **NEW SIDEBAR MENU: KANBAN BOARD (JIRA-STYLE FOR LEADS)**

Create a distinct sidebar entry `Kanban Board`, beside `Dashboard` and `Leads`. It is a **CRM lead-status Kanban**, visually inspired by Jira's usability, not an actual Jira connector or clone of Jira issue/project features.

**V1 board:**
- Six horizontally scrollable columns: `New`, `Interested`, `Contacted`, `Follow-up`, `Converted`, `Not Interested`.
- Each column shows its accurate status count for the **currently authorized/filtered dataset**, and lazy-loads/page-fetches cards (do not eagerly fetch every lead).
- Cards display: customer name or safe fallback, normalized phone (where available), latest message preview (safely truncated), assigned employee (if any), latest activity time, and a small comment-count indicator if practical.
- Provide search and filters by phone/name, assigned user, created-date range and WhatsApp source/account where authorized. Keep filters consistent with the Leads List. Show clear/reset filters and empty-column states.
- Use **Angular CDK DragDrop** for pointer-based cross-column moves; provide an **accessible keyboard/status-menu alternative** for users who cannot drag.
- On drop into another column: call the existing lead status API with `LeadId`, target status, and expected version/ETag. Backend validates membership, role, target status, current version and tenant ownership; saves lead + activity atomically; returns updated record/version.
- Provide visible saving state, disabled duplicate submissions, safe optimistic UI (if used), rollback to server truth on failure, and a useful `409 Conflict` message if another employee moved the same lead.
- Do not treat same-column card movement as persisted reordering in V1. Use stable server-defined sorting, not accidental client-only positions.
- Clicking a card opens the **same authorized Lead Detail drawer/page** used by Leads List; show Overview, WhatsApp Messages, Activity History, Internal Comments. Switching views must not create duplicate data.
- After other employees update statuses, SignalR notifies the board to reconcile affected cards and counts; reconnect triggers fresh API fetch.
- Board requests must be server-side, page/column limited, tenant-scoped and permission-aware. Avoid `GET all leads` for every board load.
- If filtering and concurrent updates create ambiguous counts, re-fetch authoritative board summary.

**Kanban API proposals (finalize in API design):**
- `GET /api/v1/kanban/summary` (counts per status, respecting filters/tenant)
- `GET /api/v1/kanban/cards?status=...&cursor=...&limit=...` (bounded, stable sorted cards, server-side filters)
- `PATCH /api/v1/leads/{leadId}/status` (reused by Kanban/list/detail; expected version)

**Kanban is in V1, not future scope.** Do not implement epics, sprints, issue types, Jira cloud API, workflow automation, swimlanes, WIP limits, custom columns, or drag-position persistence now.

## A10. **NEW: INTERNAL COMMENTS AND COMPLETE ACTIVITY HISTORY**

**Lead Detail layout:**
- `Overview`: customer/contact/source/status/assignee/latest message.
- `WhatsApp Messages`: incoming messages in chronological order; outgoing only if verified official events support it.
- `Activity History`: read-only newest-first activity feed or timeline with exact UTC time displayed in user's locale, action, actor (employee/system), changed field and old/new values when appropriate; optionally a chronological toggle.
- `Internal Comments`: list/add plain-text comments, author name and timestamp, loading/empty/error states. Comments are visible only to authorized members of that company. **Never send comments to WhatsApp.**
- Optionally show one combined `All Activity` feed with properly labeled comment/activity events, but keep the underlying APIs/data distinct.

**Comment rules:**
- Admin/Employee may create/read comments only on leads in their own company. Platform Owner does not see them by default.
- Input: nonempty, reasonable max length (propose e.g. 2,000 characters), trim/validate server-side, render as escaped text; no arbitrary HTML, file attachments, embedded scripts or rich-text editor V1.
- On create: store `LeadComments`, record a `CommentAdded` activity with safe metadata (not necessarily duplicate full comment text in audit), commit, then notify relevant company users via SignalR. Return author/timestamp/comment ID.
- V1 **does not edit or delete** comments. Never create an unaudited backdoor to mutate comment history.
- Pagination for comments/history; no unbounded loading. Historical attribution stays readable when author is disabled or renamed.
- If future compliance requires deletion/redaction, design separately with verified authorization and audited redaction, rather than arbitrary user deletion.

**History rules:**
- Automatically log lead created, customer fields updated, status changed, Kanban move source, assignment change, comment added, and relevant automatic WhatsApp intake. Do not log sensitive token values or raw private payloads in the activity feed.
- Store actor UserId when human, null/system marker for webhook/system; source is explicit (`List`, `Kanban`, `WhatsApp`, `Admin`, etc.).
- Preserve accurate event ordering using server timestamps and a stable tie-breaker; avoid double logging on a single operation.
- History is read-only to ordinary company users and is company-scoped.

**API proposals:**
- `GET /api/v1/leads/{leadId}/comments?cursor=...&limit=...`
- `POST /api/v1/leads/{leadId}/comments`
- `GET /api/v1/leads/{leadId}/activities?cursor=...&limit=...`
- `GET /api/v1/leads/{leadId}/messages?cursor=...&limit=...`

## A11. WHATSAPP CLOUD API FEASIBILITY AND INTAKE

Official WhatsApp Business Platform Cloud API **only**. Avoid unofficial automation/scraping.

**Proof of concept must be verified before production WhatsApp integration:**
- Check current Meta documentation and actual account eligibility for the relevant country/number, Business App Coexistence, onboarding, message echoes, history sync constraints and migration implications.
- Test webhook delivery using a permitted Meta test/eligible number and a secure HTTPS tunnel in development. Test manual Business App reply echoes **only if supported by the actual setup**; never promise complete historical sync.
- POC is not allowed to block unrelated local Angular/backend/database/Kanban work when Meta credentials are unavailable. Record it as a hard requirement **before Phase 8 production WhatsApp integration**, unless user explicitly approves an integration prototype with mock payloads.
- Never migrate or disrupt the user's existing Business App number without explicit approval.

**Webhook endpoints:** `GET /api/v1/webhooks/whatsapp` verification and `POST /api/v1/webhooks/whatsapp` events.

**Security/reliability:**
1. Verify `X-Hub-Signature-256` against **raw body** using Meta app secret and constant-time comparison. Unknown/invalid signatures are rejected.
2. Validate event shape and payload size; persist signed events to a **durable inbox** before acknowledging success. Return quickly once durable. No solely in-memory production queue.
3. Background worker acquires events safely under concurrency (e.g. row locks/`SKIP LOCKED`), retries with backoff, recovers after restart; protect sensitive inbox payloads, retention and access.
4. Resolve `PhoneNumberId` from verified webhook metadata to platform-owned WhatsApp account, then owning `CompanyId`; flag unknown mappings without misrouting.
5. A payload may contain multiple entries/changes/messages/status updates. Process each idempotently, not just a single message. Unique external message constraint prevents duplicates; transaction ensures lead/message/activity consistency.
6. Extract sender ID, phone when available, display name if available, message ID/type/timestamp; use safe identity matching/merge. Respect out-of-order timestamps for latest message.
7. For a new company customer create status `New`; for existing update latest-message fields and add chronological message without changing manually chosen status.
8. `MessageType` supports text, image, audio, video, document, location, contact, unknown; V1 saves metadata/safe placeholders rather than full media downloads.
9. Record outgoing chat content **only** if the supported official configuration supplies trustworthy events. Internal comments never appear as outgoing WhatsApp messages.
10. Commit database changes before sending minimal tenant-scoped SignalR notifications. Logging must redact customer details as appropriate, never log access tokens, app secrets or refresh tokens.

## A12. SIGNALR — TEAM SHARING, BOARD AND COMMENTS

- Authenticate all hub connections. Only join `company:{CompanyId}` after server checks active membership. Group names are not an authorization mechanism.
- Events: `LeadCreated`, `LeadUpdated`, `LeadStatusChanged`, `MessageReceived`, `CommentAdded`, `LeadActivityAdded`, `KanbanRefreshRequired`, `DashboardRefresh` as appropriate. Avoid redundant broadcasts: prefer minimal stable event contracts.
- Events include only necessary IDs, versions/timestamps and event types. Client re-fetches authorized detail. Do not broadcast private comment bodies or full message content to everyone when avoidable.
- A Kanban move or status update from any view updates every connected authorized user's **Leads List, Kanban Board, Lead Details, and Dashboard**. A new comment updates count/timeline on open views and may show an in-app notice.
- On reconnect revalidate auth, rejoin groups and re-fetch; SignalR does not replay missed changes by itself.
- Handle revoked users/disabled companies and manage group removal or connection termination. One small deployment can initially run one server; document multi-server scale-out only when needed.
- For user notifications respect Windows notification permissions/settings and avoid showing sensitive contents on a locked PC by default.

## A13. DASHBOARD, EXCEL AND COMMON FILTERS

**Dashboard:** counts for all six statuses plus total, latest inbound messages, recent leads, recent activity; efficient DB aggregation; company-scoped and updated after changes. Include search/status/date filters where useful. Lead List and Kanban share normalized filter semantics.

**Excel with ClosedXML:** server-side all/filtered/selected exports, company ownership and role validation on every row/selected ID; columns Customer Name, WhatsApp Number, Status, Lead Source, First Message, Last Message, Created Date, Last Message Date (optional Assigned Employee). Export only records user can access; default Admin role only in V1. Escape potential formula injection (strings that begin with `=`, `+`, `-`, `@`, control whitespace) and test. Use restricted Electron save dialog to local PC. Do not generate Excel from Angular or expose unrestricted filesystem access.

## A14. WINDOWS UI/UX AND ELECTRON SECURITY

**Sidebar (minimum):** `Dashboard`, `Leads`, **`Kanban Board`**, `Employees` (Admin), `Company Settings` (Admin), `WhatsApp Settings` (Admin), `Platform Management` (Platform Owner). Lead Detail drawer/page can open from List or Kanban.

**Visual direction:** polished commercial desktop CRM; neutral/white, restrained blue accents, clean density, intuitive icons, readable tables, drag handles/cards, proper spacing, clear hierarchy. Responsive within resizable Windows app; no heavy gradients/animation overload. Loading/empty/error states, valid form errors, useful success/conflict feedback, accessible keyboard controls, readable focus indicators. Do not use a misleading Jira logo or suggest direct Jira functionality.

**Electron:** dedicated window, icon, NSIS installer, single-instance lock, proper close/logout behavior, secure preload bridge and validated IPC, optional tray, optional desktop notification. Use `contextIsolation:true`, `nodeIntegration:false`, sandbox where compatible, restricted CSP, custom packaged-assets protocol, controlled permissions and external navigation, no unrestricted Node/filesystem bridge or Meta secrets. Prefer current Electron `safeStorage` async APIs for token encryption if supported. Protect renderer against XSS (especially comment text and WhatsApp content).

**Auto-update:** `electron-updater` **later milestone** after installer, signing plan, trusted update feed, version compatibility, staged rollout/failure recovery. Do not insist that a paid certificate is already purchased in Phase 1; discuss code signing/Windows SmartScreen before public distribution.

## A15. SECURITY, PRIVACY, PERFORMANCE, OPERATIONS

- Validate input server-side, enforce company authorization for reads and writes, rate limit sensitive endpoints, use `ProblemDetails`/safe error responses, protect exports, use HTTP security and practical CORS policy for packaged Electron origin.
- Internal comments can contain personal information: sanitize output by text escaping, set max length and retention policy, avoid putting comment bodies in general logs/telemetry, backups are protected.
- Lead Activities and WhatsApp event inbox hold personal data: access control and data minimization; set retention/deletion/redaction policy per applicable law and business need. Review currently applicable Indian DPDP requirements without unverified legal guarantees.
- Paginate List, Kanban columns, comments, activities and messages; indexed search/filter/sort. Set reasonable request size caps and API timeouts; avoid fetching every lead to render the board.
- Use migrations, health endpoints, structured logs, secrets environment/secret manager, backup and restore tests, migration rollback/operational plan, monitoring.
- Local: Docker Compose PostgreSQL; production: always-on ASP.NET Core API/SignalR and managed PostgreSQL, public HTTPS webhook, WebSocket support. Never deploy or incur charges without approval.

## A16. REQUIRED API CONTRACT (PROPOSE, THEN FINALIZE DURING RELEVANT PHASE)

Base route: `/api/v1`.

- Auth: `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/change-password`, `GET /auth/me`.
- Platform: `GET/POST /platform/companies`, company activation and first Admin provisioning via policy-protected endpoints; first Platform Owner seeded privately.
- Employees: `GET/POST /company/users`, `PATCH /company/users/{id}` with authorized company context.
- Leads: `GET /leads` paginated/filtered, `POST /leads`, `GET /leads/{id}`, `PATCH /leads/{id}`, `PATCH /leads/{id}/status`, optionally `PATCH /leads/{id}/assignment`.
- Lead subresources: `GET /leads/{id}/messages`, `GET /leads/{id}/activities`, `GET/POST /leads/{id}/comments`.
- Kanban: `GET /kanban/summary`, `GET /kanban/cards` filtered by status and paginated/cursor. Status movement reuses `/leads/{id}/status`.
- Dashboard: `GET /dashboard/summary`, `/dashboard/recent-leads`, `/dashboard/recent-messages`.
- Excel: `POST /leads/export` (all/filtered/selected, authorization enforced).
- Meta: `GET/POST /webhooks/whatsapp` with Meta verification/signature, no employee JWT for Meta webhook.
- SignalR: `/hubs/crm` secured with authenticated session and verified company membership.

Choose well-defined request/response DTOs, pagination, validation errors, ETag/version contract and conflict handling. Do not generate all these endpoints in Phase 1.

## A17. TEST PLAN AND ACCEPTANCE CRITERIA

**Use xUnit, integration tests with real PostgreSQL/Testcontainers, and desktop Angular tests.** Seed Company A and Company B, each with Admin and at least two Employees.

**Security/isolation:** A cannot read/update/delete/export B's leads; cannot read or create B comments; cannot read B history/messages; cannot move B Kanban cards; cannot call B's lead detail API; cannot receive B events or join B hub groups; no cross-company relationships can be persisted. Platform Owner has no default read access to customer messages/comments.

**Lead/Kanban:** List and board return same lead/status; six columns map exactly to status enum; moving New->Interested updates one Lead record, creates one attributed history entry and updates counts/board/List; filters and column pagination work; stale move returns 409 and UI recovers; card drag has accessible menu alternative; concurrent moves do not silently win without conflict resolution.

**Comments:** Company A Admin/Employee can add/read A comment; B cannot; empty/oversized comment rejected; HTML/XSS content rendered as text; comments are never sent to WhatsApp; correct author/time; `CommentAdded` audit and SignalR event; history cannot be altered by ordinary user; stable paginated ordering and history attribution after user disable.

**WhatsApp:** valid/invalid signatures; GET verification; duplicate and concurrent identical messages; multiple messages per payload; retries/worker crash; unknown account ID; missing name/phone; out-of-order updates; multiple WhatsApp accounts per company; correct source/tenant; reliable updates after commit.

**General:** login/lockout/revocation, token rotation/reuse, export formula injection, Excel save dialog, SignalR reconnection, proper desktop installer/uninstaller, login/logout Windows restart, backups restore smoke test, version-compatibility handling, documented deployment.

Never claim a Windows installer, Meta live integration or cloud deployment was tested unless actually verified. When tests require external setup, identify prerequisites and exact manual steps.

## A18. OUT OF SCOPE / FUTURE

**Not in V1:** automated WhatsApp replies, bulk messaging, campaigns, AI classification, automated follow-up messages, subscriptions/billing/payments/plans/entitlements, offline sync, mobile apps, media downloads, complicated per-lead ACLs, advanced analytics, Jira API integration, epics/sprints/issue management, custom Kanban workflows/columns, persisted within-column card order, comment editing/deleting/attachments/mentions, complex notifications/automation, self-service Meta Embedded Signup.

**Future subscriptions:** company/tenant foundation should allow later plans, payment, limits, renewal, etc. **Do not create subscription tables, screens, services, plan enforcement or payment integration now.**

## A19. ORDERED DEVELOPMENT PHASES (APPROVAL REQUIRED)

**Phase 0 — Architecture and feasibility planning:** Review requirements, current version compatibility, major risks, company security, comments/board design, Meta Coexistence POC plan, environment prerequisites, architecture decisions and acceptance tests. A live Meta POC may be performed when credentials exist; do not delay unrelated development if unavailable. **First response is planning only, NO code/files/install.**

**Phase 1 — Secure Angular + Electron foundation:** Create desktop shell, Angular routing/theme/sidebar shell (including placeholder navigation routes for Kanban and Leads but not functional features), secure main/preload, custom protocol/CSP, dev build; verify Windows window runs. Do not fake backend functionality.

**Phase 2 — ASP.NET Core + local PostgreSQL foundation:** Four projects, EF/Npgsql, Docker Compose DB, DI, Serilog, health/version endpoints, initial empty DbContext and desktop-to-API connectivity; tests.

**Phase 3 — Multi-tenant database foundation:** Companies, Users/CompanyUsers schema, tenant context, scoped relationships, global filters/write checks, RLS decision, indexes, migrations, two-company isolation tests. Design Comments/Activities/Leads keys before later migrations; do not implement all features now.

**Phase 4 — Authentication, Company Admin, Employees:** ASP.NET Identity/JWT and refresh flow, protected Electron session, company role policies, Platform Owner seed/company provisioning, Admin employee management, disablement/revocation tests.

**Phase 5 — Leads, statuses, messages and activity foundation:** Lead/Message/LeadActivity schema, APIs, list/detail, filters, assignment, status change use case, concurrency and initial activity logging. Mock/test fixtures only in tests/dev.

**Phase 6 — NEW Kanban Board + Internal Comments + Activity UI:** Sidebar Kanban with six columns, Angular CDK drag/drop and accessible status action, server-paginated board data/counts, status update reused from Phase 5; LeadComments schema/APIs; Overview/Messages/History/Comments UI, safe authoring, append-only activities, optimistic conflict handling, multi-tenant tests. Fully functional via backend, not a static design.

**Phase 7 — SignalR live collaboration:** Company-scoped events for Leads/List/Kanban/Dashboard, comments/history updates, authenticated membership, access revocation, reconnect/refetch, multi-client and cross-tenant tests.

**Phase 8 — WhatsApp Cloud API:** Complete or explicitly review Meta POC first; official webhook GET/POST, signature validation, account mapping, durable inbox, background worker, idempotency, lead/message/activity update, SignalR notification, message-echo limitations, tests. No migrating live number without approval.

**Phase 9 — Dashboard + Excel:** Real summary/recent widgets, status and Kanban counts, company-scoped/role-gated ClosedXML all/filtered/selected exports, local Electron save dialog, security tests.

**Phase 10 — Full QA, performance and security review:** xUnit/integration, cross-company negative tests, DnD/concurrency, comments/history/XSS, webhook retries, Electron security and Windows manual tests, backup/restore drill.

**Phase 11 — Production deployment + Windows installer:** Always-on API and managed DB, HTTPS domain/webhook, backups, secrets, monitoring, packaged NSIS installer, code-signing plan and real two-company smoke tests. Manual installers at first.

**Phase 12 — Signed updates and release management (separate approval):** Electron updater, signing, trusted feed, staged release, rollback, version support. Only after stable initial deployment.

**Do not move phases or collapse them without explaining implications and asking for approval.** Phase 0 Meta POC is a risk gate before actual WhatsApp integration, not an excuse to block local work on Kanban or CRM.

## A20. DOCUMENTATION AND PHASE RESPONSE FORMAT

Maintain `docs/REQUIREMENTS.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API_ENDPOINTS.md`, `DEVELOPMENT_PROGRESS.md`, `DEPLOYMENT.md`, `DECISIONS.md`. Keep concise, correct, version-controlled. After each approved phase update progress/decision docs.

For **each phase**, respond with:
1. Objective and user-visible outcome.
2. Architecture and exact decisions/trade-offs.
3. Dependencies and pinned compatible versions.
4. Files to create/change.
5. Implementation tasks (`- [ ]` checklist).
6. Acceptance criteria and tests.
7. Implementation changes (**only after phase approval**).
8. Exact commands to run/test.
9. Actual observed results, unresolved errors, limitations.
10. Next phase preview, then **STOP and wait for approval**.

---

# PART B — FIRST MESSAGE TO SEND TO ANTIGRAVITY

Read and follow **Mini CRM — Antigravity Master Development Specification (V5), Part A** in the workspace rules. Start with **PHASE 0 PLANNING ONLY**.

**DO NOT write code, create/modify project files, install packages, run migrations, buy services, deploy, or change any WhatsApp number yet.**

1. Audit the full specification for conflicts, missing decisions, practical implementation risks and feasibility. Clearly distinguish confirmed decisions from assumptions.
2. Check official documentation for current Angular/CDK, Node, TypeScript, Electron, .NET, EF Core, Npgsql, PostgreSQL, Tailwind and related dependency compatibility. Provide exact recommended versions with reasons.
3. Explain how the packaged Angular/Electron app talks to ASP.NET Core over HTTPS/SignalR, how auth and tenant isolation work, and how the shared database stays private between companies.
4. **Explicitly review the new Kanban requirement:** sidebar, six lead-status columns, board filtering/pagination, Angular CDK drag/drop, server-authorized status update, concurrency and rollback, consistency between Board/List/Dashboard.
5. **Explicitly review the new internal Comments and Activity History requirement:** distinct from WhatsApp messages, database entities, authorship, append-only history, permissions, XSS protection, pagination, API endpoints and SignalR behavior.
6. Review lead identity, missing sender phone, multiple WhatsApp accounts, late/out-of-order messages, webhook retries and durable processing; identify what requires a real Meta Cloud API/Coexistence proof of concept.
7. Review authentication/session security (including Electron encrypted refresh-token persistence) and company/Platform Owner roles; recommend whether PostgreSQL RLS should be adopted now or deferred.
8. Propose the final monorepo structure, table/relationship/constraint map and phase-by-phase plan, specifically including **Phase 6 Kanban + Comments + History**.
9. Produce a **detailed Phase 1 plan** with files/packages, commands to run after approval, measurable acceptance tests and known constraints. Do not actually execute it yet.
10. List credentials/external services needed in later phases and the exact steps needed to verify live WhatsApp Coexistence. Make clear that the POC does not block unrelated initial coding.

Use sensible defaults for minor choices. Do not re-ask decisions already fixed by the specification. Ask only a genuinely blocking question, if essential.

**THEN STOP AND WAIT FOR MY EXPLICIT APPROVAL BEFORE PHASE 1.**
