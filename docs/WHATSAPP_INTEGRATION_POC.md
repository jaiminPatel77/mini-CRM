# WhatsApp Cloud API Integration & Proof-of-Concept (POC) Specification

## 1. Executive Summary & Feasibility Analysis

Mini CRM integrates strictly with the **Official WhatsApp Business Platform Cloud API** (Graph API v22.0) hosted on Meta's enterprise infrastructure. Unofficial libraries (e.g. `whatsapp-web.js`, Puppeteer scrapers, reverse-engineered web protocols) are prohibited under Rule A11 to prevent account bans, rate-limit lockouts, and compliance violations.

### 1.1 Feasibility Findings & Constraints

1. **Meta Onboarding & Number Migration Constraints:**
   - **Do not migrate existing live customer WhatsApp numbers** without explicit planning and consent. Once a phone number is registered with WhatsApp Cloud API, it can no longer be used simultaneously in the standard consumer WhatsApp mobile app unless Business App Coexistence is supported and configured for that specific number.
   - For development and automated testing, mock payloads and dedicated test numbers (e.g., Meta Developer Test Phone Number `1555...`) must be used.

2. **Business App Coexistence & Message Echoes:**
   - Under standard WhatsApp Cloud API, messages sent by a human operator from the WhatsApp Business App mobile phone will only generate webhook echoes (`messages` with outgoing direction) if the WABA is enrolled in supported Coexistence programs.
   - Therefore, our V1 ingest engine reliably records all **inbound** messages (`Direction: Inbound = 1`) received via webhooks and all outbound messages dispatched via API.
   - Internal CRM comments written by team members are strictly internal (`LeadComments`) and are **never** transmitted to Meta or sent as WhatsApp messages.

3. **Webhook Latency and Durability Guarantee:**
   - Meta requires webhook endpoints to acknowledge receipt with HTTP 200 within 20 seconds; in practice, Meta drops webhooks or triggers aggressive retry backoff if responses exceed 3–5 seconds.
   - To guarantee zero lost messages and sub-100ms HTTP responses, Mini CRM implements a **Durable Database Inbox** pattern (`WhatsAppInbox` table). Incoming raw payloads are validated, persisted to the database, and immediately acknowledged with HTTP 200. An asynchronous background worker (`WhatsAppInboxBackgroundWorker`) processes pending items transactionally.

---

## 2. Security Architecture

### 2.1 Webhook Verification Handshake (`GET /api/v1/webhooks/whatsapp`)
- Parameter validation:
  - `hub.mode == "subscribe"`
  - `hub.verify_token == configuredToken` (configured in `WhatsApp:VerifyToken`)
- Successful validation returns `hub.challenge` as plain text (`text/plain; charset=utf-8`) with HTTP 200.
- Failed verification immediately returns HTTP 403 Forbidden.

### 2.2 Signature Validation (`POST /api/v1/webhooks/whatsapp`)
- Every incoming webhook includes the header `X-Hub-Signature-256: sha256=<hex_hash>`.
- The raw byte stream of the HTTP request body is hashed using HMAC-SHA256 with the Meta Application Secret (`WhatsApp:AppSecret`).
- Hashes are compared using `CryptographicOperations.FixedTimeEquals` to prevent side-channel timing attacks.
- Unknown, missing, or mismatched signatures are rejected with HTTP 401 Unauthorized before any JSON parsing or database storage occurs.

---

## 3. Webhook Ingestion & Idempotency Pipeline

```
[Meta Cloud API Webhook]
           │
           ▼
[POST /api/v1/webhooks/whatsapp]
           │
     HMAC-SHA256 Check (AppSecret)
           │
    Save raw payload to
    [WhatsAppInbox] (Status: Pending)
           │
     Return HTTP 200 OK (< 50ms)
           │
           ▼
[WhatsAppInboxBackgroundWorker]
           │
    Picks Pending Items (Status: Processing)
           │
    Resolve PhoneNumberId -> WhatsAppAccount -> CompanyId
           │
    Deduplicate by (CompanyId, WhatsAppMessageId)
           │
    Find or Create Lead (Status: New, Source: WhatsApp)
    * If existing: update LastMessage & LastMessageAt
      (do NOT alter user-chosen status)
           │
    Insert Message (Direction: Inbound)
           │
    Record Activity (ActionType: WhatsAppMessageReceived)
           │
    Commit EF Transaction
           │
    Dispatch Tenant-Scoped SignalR Notifications:
      - PublishMessageReceivedAsync
      - PublishLeadCreatedAsync (if new)
      - PublishLeadActivityAddedAsync
           │
    Mark Inbox Item (Status: Processed)
```

---

## 4. Multi-Tenant Isolation & Account Mapping

1. **Account Resolution:**
   - Each tenant registers their WhatsApp phone numbers in `WhatsAppAccounts` (`PhoneNumberId`, `WabaId`, `CompanyId`, `DisplayName`, `DisplayPhoneNumber`).
   - `PhoneNumberId` is indexed with a global unique constraint.
   - When a webhook arrives, the worker extracts `phone_number_id` from metadata and resolves the owning company.
   - If `phone_number_id` is unknown, the item is flagged as `Failed` with an informative error message and **never misrouted** to another company.

2. **Deduplication:**
   - A unique composite index on `(CompanyId, WhatsAppMessageId)` in the `Messages` table prevents duplicate message insertion even when Meta retries webhook delivery.

3. **Status Preservation:**
   - When an existing lead sends a new WhatsApp message, their `LastMessage` and `LastMessageAt` are updated chronologically.
   - The lead's current `Status` (e.g. `Contacted`, `FollowUp`, `Converted`) is preserved and never overwritten back to `New`.

