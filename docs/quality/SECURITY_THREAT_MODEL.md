# Security Threat Model & Defense-in-Depth Review

## 1. Trust Boundaries & Threat Landscape

The Mini CRM architecture defines four distinct trust boundaries:
1. **Desktop Client / Electron Renderer:** Untrusted execution environment; user-controlled memory and local storage.
2. **IPC Channel (Electron Preload Bridge):** Controlled boundary between Web Renderer and Node.js host process.
3. **Public Network / API Perimeter:** Untrusted external traffic entering ASP.NET Core Kestrel HTTP/WebSocket endpoints.
4. **Tenant Data Boundary:** Multi-tenant database boundary isolating Company A from Company B and from Platform Owner management data.

```mermaid
flowchart TD
    subgraph TB1 [Untrusted Client Boundary]
        UI[Angular 18 Renderer]
    end

    subgraph TB2 [Electron Secure IPC Boundary]
        Preload[contextBridge Preload Script]
        MainProc[Electron Main Process Node.js]
        UI -->|Limited contextBridge APIs| Preload
        Preload -->|IPC Send/Invoke| MainProc
    end

    subgraph TB3 [Network & API Trust Boundary]
        Kestrel[ASP.NET Core Kestrel Gateway]
        RateLimit[Rate Limiter & Auth Filter]
        MainProc -->|HTTPS / WSS Bearer Auth| Kestrel
        Kestrel --> RateLimit
    end

    subgraph TB4 [Multi-Tenant Data Trust Boundary]
        TenantMW[Tenant Resolution Middleware]
        EF[EF Core Query Filters & ChangeTracker]
        DB[(PostgreSQL Multi-Tenant Database)]
        RateLimit --> TenantMW
        TenantMW --> EF
        EF --> DB
    end
```

---

## 2. Risk Classification Matrix (P0 / P1 / P2 / P3)

### P0 â€” Critical (Immediate Exploit / Tenant Data Breach / System Compromise)
| Finding ID | Threat & Vulnerability Description | Impact | Mitigation & Defense-in-Depth Verification |
|---|---|---|---|
| **SEC-P0-01** | **Direct Object Reference (BOLA) on Tenant Entity Access** | An authenticated user from Company A crafts an API request targeting an ID belonging to Company B (e.g. `/api/v1/leads/{companyB_leadId}`). | Verified mitigated by EF Core global query filters (`HasQueryFilter(l => !HasTenant \|\| l.CompanyId == CurrentTenantCompanyId)`). Even if Company B's GUID is known, EF Core returns 404 Not Found. Verified with integration test `AccessCrossTenantLead_ReturnsNotFound`. |
| **SEC-P0-02** | **Cross-Tenant Write / Injection in SaveChanges** | An attacker or compromised service manipulates the `CompanyId` payload during a POST or PATCH operation to write records into another company's partition. | Verified mitigated by `MiniCrmDbContext.EnforceTenantBoundariesAndAudit()`. If `entry.Entity.CompanyId != activeCompanyId`, an `InvalidOperationException` is thrown before any SQL command is emitted. |
| **SEC-P0-03** | **Electron Remote Code Execution via IPC Bypass** | Malicious content in the renderer escalates privileges into Node.js runtime to execute arbitrary operating system shell commands. | Verified mitigated: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Preload script exposes strictly whitelisted APIs via `contextBridge.exposeInMainWorld()`. No arbitrary IPC invocations permitted. |

---

### P1 â€” High (Privilege Escalation / Concurrency Data Race / Denial of Service)
| Finding ID | Threat & Vulnerability Description | Impact | Mitigation & Defense-in-Depth Verification |
|---|---|---|---|
| **SEC-P1-01** | **Race Condition on Per-Company User Caps** | Two administrators simultaneously submit employee creation requests when only 1 seat remains, both succeeding due to non-atomic read-then-write checks. | **Design Requirement:** Enforce company user cap checks inside a serializable transaction with `SELECT ... FOR UPDATE` row lock on `CompanyUserLimits` in PostgreSQL. |
| **SEC-P1-02** | **Accidental Last-Admin Lockout** | A Company Admin deactivates their own account or the sole remaining admin in the company, leaving the tenant orphaned with no administrator. | **Defect Identified:** `EmployeeService.SetEmployeeStatusAsync` must query the count of active admins (`Role == Admin && IsActive == true`) and throw a 400 Bad Request if the target user is the final remaining active admin. |
| **SEC-P1-03** | **CSV / Formula Injection in Lead Exports** | A malicious lead contains a customer name or notes starting with `=`, `+`, `-`, or `@`. When exported to Excel/CSV, opening the file in Microsoft Excel triggers dynamic formula execution. | Verified mitigated: `ExcelExportService.cs` sanitizes every cell text starting with formula trigger characters by prepending a single quote `'` and stripping dangerous commands. |
| **SEC-P1-04** | **WhatsApp Webhook Spoofing / Tampering** | An attacker sends forged inbound WhatsApp messages directly to `/api/v1/whatsapp/webhook` to inject fake leads or conversation logs. | Verified mitigated: `WhatsAppWebhookService` validates the HMAC-SHA256 signature in the `X-Hub-Signature-256` header against the company's WhatsApp app secret. Requests failing signature verification are rejected immediately with 401 Unauthorized. |

---

### P2 â€” Medium (Stored XSS / Token Lifetime / Data Sanitization)
| Finding ID | Threat & Vulnerability Description | Impact | Mitigation & Defense-in-Depth Verification |
|---|---|---|---|
| **SEC-P2-01** | **Stored XSS in Announcements & Internal Comments** | An administrator or platform owner publishes an announcement or comment containing `<script>` or event handlers (`onerror=...`). | Mitigated: Angular template binding automatically encodes strings (`{{ ... }}`). In addition, backend validation will reject unescaped HTML/script tags in announcement bodies, and any HTML rendering will utilize Angular `DomSanitizer` with strict security contexts. |
| **SEC-P2-02** | **Refresh Token Reuse & Replay Attacks** | An attacker intercepts an expired or used refresh token and attempts to generate new access tokens. | Verified mitigated: `RefreshTokenService.cs` implements strict token rotation. When a refresh token is used, it is revoked. If an already-revoked token is presented, all child tokens in the chain are revoked immediately. |

---

### P3 â€” Low (Information Disclosure & Logging Hygiene)
| Finding ID | Threat & Vulnerability Description | Impact | Mitigation & Defense-in-Depth Verification |
|---|---|---|---|
| **SEC-P3-01** | **PII & Password Exposure in Application Logs** | Passwords, tokens, or customer phone numbers leak into stdout or log files. | Verified mitigated: Serilog log masking filters out `Password`, `AdminPassword`, `RefreshToken`, and `AccessToken` fields from structured log events. |
| **SEC-P3-02** | **Client-Side Cache Exposure on Shared Workstations** | User JWT or lead data persists in localStorage after logout on a shared desktop. | Verified mitigated: `AuthService.logout()` explicitly clears tokens from `localStorage`, terminates the active SignalR connection, and resets all Angular signals. |

