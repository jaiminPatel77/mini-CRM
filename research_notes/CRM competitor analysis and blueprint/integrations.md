# Third-Party Integrations for a Multi-Tenant SaaS CRM (ASP.NET Core + PostgreSQL, India SMB focus) — status as of Dec 2026

Research date: 2026-12-07. Verification legend used throughout:
- **[V]** = fetched or search-confirmed during this session (Nov/Dec 2026 page versions).
- **[D]** = stated from the vendor's official documentation as known before this session, with the canonical doc URL given but **not re-fetched this session**. Figures marked [D] are long-standing but should be re-checked before being put in a customer-facing document.
- Pricing and policy pages change often. Every price below should be treated as "as of the date stated" and may already be out of date.

---

## 1. WhatsApp Business Platform (Cloud API, Business Management API, templates, pricing, limits, Embedded Signup)

### Takeaway
Cloud API, hosted by Meta, is now the only option: On-Premises API was sunset on 23 Oct 2025. Pricing has been per delivered message since 1 Jul 2025. **Big Oct 2026 change:** service messages and utility messages sent inside the customer-service window are charged again, with a free tier of 1,000 service messages per number per month. India accounts must bill in INR by 31 Dec 2026. Marketing templates sent through plain Cloud API sunset on 13 Oct 2027 in favour of the Marketing Messages API. For a multi-tenant CRM the route is to become a **Tech Provider** and onboard tenants via **Embedded Signup**, with tenants paying Meta directly, or to become a Solution Partner with a credit line. Complexity: **High**.

### Cited Findings
**Integration method and APIs**
- **[V]** On-Premises API was "officially sunset on October 23, 2025 and is no longer available. Please use Cloud API instead." Cloud API offers "up to 1,000 messages per second" — [On-Premises API sunset](https://developers.facebook.com/docs/whatsapp/on-premises/sunset)
- **[V]** Migrating a number registers it to Cloud API and deregisters it from On-Prem. A number can be on only one API at a time, and inbound messages are silently dropped during the switch — [Migration guide](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/migrating-from-onprem-to-cloud)
- **[V] NEW (blog 21 Oct 2026):** "marketing messages on WhatsApp sent through the Cloud API will sunset on October 13, 2027." The replacement is the **Marketing Messages API for WhatsApp**. Migration steps:
  - accept the MM API terms;
  - go live on the MM API endpoint;
  - route utility messages that Meta reclassifies as marketing to the MM API.
  Meta estimates about 2 weeks of integration work — [Meta for Developers blog](https://developers.facebook.com/blog/post/2026/10/21/sunsetting-marketing-messages-on-the-cloud-api/)
- **[D]** Cloud API is a Graph API REST interface (`POST /{phone-number-id}/messages`). WhatsApp Business Management API covers WABA and phone-number management and template CRUD (`/{waba-id}/message_templates`). Webhooks arrive on the app's `whatsapp_business_account` object with the `messages` field, which carries both inbound messages and `statuses` (sent/delivered/read/failed) — [Cloud API docs](https://developers.facebook.com/docs/whatsapp/cloud-api), [Webhooks](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks)

**Pricing (per-message model)**
- **[V]** Per-message pricing has applied since 1 Jul 2025. Meta charges only for delivered business-to-user messages and never for user-to-business messages. Rate = category × recipient country code.
  - Template categories: Marketing, Utility, Authentication.
  - Non-template "Service" messages are allowed only inside the 24-hour customer service window.
  - A new **Meta Business Agent** category arrived on 1 Jul 2026 at $2.00 per 1M tokens, which Meta puts at about 4–5 cents per message — [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing)
- **[V]** Free messages and windows:
  - Service messages were free from 1 Nov 2024.
  - **From 1 Oct 2026** each business phone number gets **1,000 free service messages per month**. The allowance does not roll over, and the 1,001st message is charged.
  - Utility messages inside the CS window were free from 1 Jul 2025, but **charging resumed 1 Oct 2026**.
  - **Free Entry Point window:** a reply to a Click-to-WhatsApp ad opens a window of up to **7 days** in which marketing, utility, authentication and service messages are all free (Meta Business Agent messages are still charged).
  - Eligible governments and non-profits get free service messages from 1 Oct 2026 to 31 Dec 2027 — [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing)
- **[V]** Volume tiers apply to utility and authentication only. They are counted per market and category, aggregated across the business portfolio, and reset monthly. The `account_update` webhook fires `VOLUME_BASED_PRICING_TIER_UPDATE` — [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing)
- **[V] India specifics:**
  - INR billing localisation launched 1 Jan 2026 for businesses whose sold-to country is India. Their WABAs **must move to INR by 31 Dec 2026**. **From 1 Jan 2027 Meta stops delivering messages from non-INR accounts** of those businesses.
  - A Currency Migration API has been available since 1 Jun 2026.
  - India's marketing rate rose on 1 Jan 2026 and the authentication-international rate rose on 1 Apr 2026.
  - On 1 Jan 2027 the USD rate card decreases for India while the INR card stays unchanged — [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing)
- **[V, secondary — verify on Meta's rate card]** India INR list rates per delivered message, ex-GST:
  - **Marketing ₹0.8631**, up from ₹0.7846 on 1 Jan 2026.
  - **Utility and Authentication about ₹0.115**.
  - One BSP (AiSensy) quotes ₹1.09 for marketing and ₹0.145 for utility/auth. Those figures likely include BSP markup and **conflict** with the majority — [MyOperator blog](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026), [Chatmaxima India rates (Jul 2026)](https://chatmaxima.com/whatsapp-api-pricing/india/), [AiSensy](https://m.aisensy.com/blog/whatsapp-api-new-pricing/), [Monty Mobile](https://montymobile.com/blogs/whatsapp-business-api-pricing-in-india-inr-rates-gst-and-the-2026-currency-migration-deadline)
- **[V]** Authentication-international rates: eligibility has been assessed across 18 markets since 1 Sep 2026. Nine new markets got the rate on 1 Oct 2026 — [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing)

**Free tier, trial, or paid**
- API access is free; there is no platform fee from Meta. Messaging is **paid per delivered template message**. Service messages are free up to 1,000 per number per month from Oct 2026. FEP windows are free. Meta has no "free trial". BSPs add their own markup or subscription — [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing)

**Throughput and messaging limits**
- **[V]** Messaging limits (how many unique users a business can start conversations with in a rolling 24h) are now set **per business portfolio** and shared by all of its numbers. Values are 2,000, 10,000, 100,000 or UNLIMITED — [Messaging limits](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits)
- **[V, secondary — sources differ]** New portfolios start at 250. Business verification or a quality-based path lifts the limit to 2,000. The limit has been portfolio-level since Oct 2025 — [Bloomreach](https://documentation.bloomreach.com/engagement/docs/whatsapp-messaging-limits), [8x8](https://cpaas.8x8.com/ph/blog/important-update-whatsapp-messaging-limits-changing-october-7-2025/)
- **[V]** Cloud API throughput is up to 1,000 msgs/sec per number at the top level — [On-Prem sunset page](https://developers.facebook.com/docs/whatsapp/on-premises/sunset). **[D]** The default throughput is 80 mps per number, upgraded automatically once eligible — [Throughput](https://developers.facebook.com/docs/whatsapp/cloud-api/overview#throughput)

**Templates, opt-in and the 24h window**
- **[D]** Templates must be submitted and approved before use. Categories are Marketing, Utility and Authentication, and Meta can **re-categorise** templates. Status changes arrive via the `message_template_status_update` webhook — [Templates](https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates)
- **[D]** Businesses must obtain opt-in before sending business-initiated messages. Free-form replies are only possible within 24h of the user's last message — [Opt-in policy](https://developers.facebook.com/docs/whatsapp/overview/getting-opt-in), [WhatsApp Business Messaging Policy](https://business.whatsapp.com/policy)

**Webhooks**
- **[D]** Meta webhooks (common to WhatsApp, Lead Ads, Instagram and Messenger) work as follows:
  - **Verification handshake:** a GET with `hub.mode=subscribe`, `hub.verify_token` and `hub.challenge`; the endpoint echoes the challenge.
  - **Signature:** POST payloads are signed with **`X-Hub-Signature-256`**, an HMAC-SHA256 of the raw body keyed with the App Secret.
  - **Transport:** HTTPS with a valid TLS certificate is required; self-signed certificates are rejected.
  - **Retries:** failed deliveries are retried with decreasing frequency for up to 36 hours.
  - **Ordering:** not guaranteed, and duplicates are possible, so dedupe on message ID — [Graph API Webhooks – Getting started](https://developers.facebook.com/docs/graph-api/webhooks/getting-started), [WhatsApp webhooks](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks)

**Multi-tenant route (Tech Provider / Solution Partner / Embedded Signup)**
- **[V]** Embedded Signup "creates the required WhatsApp assets for clients who finish the flow and authorizes your app to use them". Tech Providers should use **business integration system user tokens**, obtained by exchanging the code returned when the client completes the flow — [Solution providers overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/overview/), [Upgrade to Tech Partner](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/upgrade-to-tech-partner/)
- **[D]** How the routes differ:
  - A **Tech Provider** needs Meta business verification, App Review (advanced access for `whatsapp_business_management` and `whatsapp_business_messaging`) and Embedded Signup. Each tenant's WABA has its own payment method, so the tenant pays Meta directly.
  - A **Tech Partner** is an upgraded Tech Provider with partner benefits.
  - A **Solution Partner (BSP)** can extend its own credit line and bill clients. It is a formal Meta partner program.
  — [Get started as Tech Provider](https://developers.facebook.com/docs/whatsapp/solution-providers/get-started-for-tech-providers)

### Inferences
- **Design for INR-billed tenant WABAs.** Tenants on USD WABAs stop delivering on 1 Jan 2027.
- **Show a per-tenant WhatsApp cost meter.** The Oct 2026 re-introduction of service-message charges means the 1,000 free messages per number need tracking.
- **Build the template-send abstraction now.** Marketing sends must move to the Marketing Messages API by Oct 2027, so the abstraction should route by category: Marketing goes to the MM API, Utility/Auth/Service go to Cloud API.
- **Lowest-friction path for an Indian SMB CRM:** Tech Provider plus Embedded Signup, with the tenant paying Meta directly. This avoids handling message billing and GST on resale. Partnering with an existing BSP (Gupshup, Interakt, AiSensy, etc.) is a faster MVP alternative, but adds markup and lock-in.
- **Store data in a fixed shape:**
  - `waba_id`, `phone_number_id`, encrypted business token and webhook `entry.id` per tenant;
  - one shared webhook endpoint, fanned out by `phone_number_id` to tenant;
  - idempotency on `messages[].id` and `statuses[].id`.

### Gaps
- The official India INR rate card values could not be read directly (it is a downloadable CSV). The ₹ figures above are from secondary BSP sources and conflict.
- The exact post-1-Oct-2026 India rate for service messages beyond the free 1,000 was not found.
- The current Tech Provider onboarding limits (for example, a cap on clients onboarded per week before verification) were not verified this session.

---

## 2. Facebook Lead Ads

### Takeaway
Real-time leads come from a Page-level `leadgen` webhook plus a Graph API fetch of `/{leadgen_id}`. Backfill uses `/{form_id}/leads` with a `time_created` filter. The CRM needs Advanced Access via App Review and Meta business verification. Each tenant connects through Facebook Login for Business and installs the app on their Page with `subscribed_apps`. Complexity: **Medium**.

### Cited Findings
- **[V]** Permissions:
  - Full lead plus ad-level data requires `ads_management`, `leads_retrieval`, `pages_show_list`, `pages_read_engagement` and `pages_manage_ads`.
  - `pages_manage_metadata` is needed when using webhooks.
  - The token must belong to a person who can advertise on the ad account and the Page — [Retrieving leads](https://developers.facebook.com/docs/marketing-api/guides/lead-ads/retrieving)
- **[V]** The webhook `changes[].field = "leadgen"` carries `leadgen_id`, `form_id`, `ad_id`, `adgroup_id` and `page_id`. Pings "can take a few minutes". Use a **long-lived Page token**. The app must be installed on the Page — [Retrieving leads](https://developers.facebook.com/docs/marketing-api/guides/lead-ads/retrieving)
- **[D]** Install the app with `POST /{page-id}/subscribed_apps?subscribed_fields=leadgen` using a Page access token — [Webhooks for Lead Ads](https://developers.facebook.com/docs/marketing-api/guides/lead-ads/quickstart/webhooks-integration)
- **[V]** Bulk reads use `/{AD_ID}/leads` or `/{FORM_ID}/leads` with `filtering=[{field:"time_created",operator:"GREATER_THAN",value:<unix>}]`. Custom disclaimer responses come from `custom_disclaimer_responses`, not `field_data` — [Retrieving leads](https://developers.facebook.com/docs/marketing-api/guides/lead-ads/retrieving)
- **[V]** Rate limit: **200 × 24 × (number of leads created in the past 90 days)** calls per Page per 24h — [Retrieving leads](https://developers.facebook.com/docs/marketing-api/guides/lead-ads/retrieving)
- **[V]** Leads Access Manager: if business admins customised leads access, a Page admin's access depends on that configuration; otherwise all Page admins have access. A CRM app also has to be granted access in Leads Access Manager (Business Settings > Integrations > Leads Access) — [Retrieving leads](https://developers.facebook.com/docs/marketing-api/guides/lead-ads/retrieving)
- **[D]** Lead data is retrievable via the API for **90 days** after submission. The retrieving page fetched this session did **not** state this; it only used "past 90 days" in the rate formula — [Lead Ads FAQ/help](https://www.facebook.com/business/help/1440176552724185)
- **Pricing:** the API is free. Advertisers pay for ads only.

### Inferences
- Persist `leadgen_id`, the Meta Lead ID, on the CRM lead. It is the primary match key for Conversions API for CRM (section 4).
- Run a nightly reconciliation job per tenant form using the `time_created` cursor to catch missed webhooks. Webhooks can be late or lost, and data expires after about 90 days.

### Gaps
- The 90-day retention was not re-confirmed on a 2026 page.
- Whether Leads Access Manager still requires an explicit CRM grant in the 2026 UI was not re-verified.

---

## 3. Instagram (messaging, comments/mentions, lead forms)

### Takeaway
There are two API paths:
- **Instagram API with Instagram Login**, the newer route that needs no Facebook Page, using `instagram_business_*` scopes.
- **Instagram Messaging via the Messenger Platform**, using Facebook Login plus a linked Page.

Both deliver DMs, comments and mentions over Meta webhooks. Messaging follows a 24h window, with a 7-day `HUMAN_AGENT` tag. Instagram lead forms surface through the Lead Ads API. Complexity: **Medium–High** because of App Review.

### Cited Findings
- **[V]** Instagram Login messaging webhook fields: `messages`, `messaging_optins`, `messaging_postbacks`, `messaging_reactions`, `messaging_referrals` and `messaging_seen`. Messages delivered via API or webhook are not marked Read in the IG inbox until a reply is sent — [Instagram Login – Messaging API](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api)
- **[V]** Requesting `instagram_business_manage_messages` adds the **Human Agent** feature during App Review. It allows replies with the `HUMAN_AGENT` tag **within 7 days** of the user's message. Apps must offer a path to a human agent — [Messenger/IG messaging policy](https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy), [App review – apps for other businesses](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/app-review/apps-for-other-businesses)
- **[D]** The standard messaging window is 24h after the user's last message. Comments use the `comments` and `live_comments` webhooks; mentions use `mentions`. The scopes needed are `instagram_business_basic`, `instagram_business_manage_messages` and `instagram_business_manage_comments`, and only Business/Creator accounts qualify — [Instagram Platform overview](https://developers.facebook.com/documentation/instagram-platform/overview), [Webhooks](https://developers.facebook.com/docs/instagram-platform/webhooks)
- **[D]** Instagram lead-gen ads use Meta Lead Ads forms, which are retrieved through the same `leadgen` webhook and Lead Ads API as Facebook (section 2) — [Lead Ads](https://developers.facebook.com/docs/marketing-api/guides/lead-ads)
- **Pricing:** the API is free. There is no per-message charge for IG DMs (none was found in any source).

### Gaps
- The exact 2026 Instagram messaging rate limits (per IG account per hour) were not verified.

---

## 4. Meta Ads (Marketing API insights) and Conversions API for CRM

### Takeaway
Use the Marketing API **Insights** endpoints to pull spend, impressions and clicks per campaign, ad set and ad for ROI and attribution. Use **Conversions API for CRM** to send lead-stage events back to Meta keyed on `lead_id`, which lets Meta optimise toward quality leads. Meta has a documented "integrate as a platform" flow for CRMs. Both are free. Complexity: **Medium**.

### Cited Findings
- **[V]** Conversions API for CRM sends CRM offline events back for businesses using FB/IG lead ads:
  - `lead_id` (15–17 digits, from the `leadgen_id` webhook field) goes in `user_data`. It is the highest-priority match key and must be valid, or the event is rejected.
  - Send **every stage change** as a separate event on the same `lead_id`, with `action_source: "system_generated"`.
  - Hash email and phone (SHA-256) if sent.
  — [Conversions API for CRM Integration](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration), [Payload specification](https://developers.facebook.com/documentation/ads-commerce/conversions-api/conversion-leads-integration/payload-specification)
- **[V]** Meta publishes a **"Conversions API for CRM: Integrate as a Platform"** guide for CRM vendors serving many advertisers — [Integrate as a Platform](https://developers.facebook.com/documentation/ads-commerce/conversions-api/guides/conversions-api-crm-for-platforms)
- **[V]** HubSpot's native Lead Sync does **not** store the Meta Lead ID, and neither does Zoho's Social integration. This is a differentiator if our CRM stores it — [How to find the Lead ID](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration/how-to-find-the-lead-id)
- **[V]** Offline events must be associated with a **dataset** (doc updated 5 Jan 2026). They dedupe only against other offline events, by `order_id` or by user — [Offline events](https://developers.facebook.com/docs/marketing-api/conversions-api/offline-events)
- **[D]** Marketing API rate limiting is **Business Use Case (BUC)** based:
  - The quota is per ad account and scales with the access tier (development vs standard) and active ads.
  - Usage is returned in the `X-Business-Use-Case-Usage` and `X-Ad-Account-Usage` headers.
  - Insights calls should use async jobs (`/act_{id}/insights` with `async=true`) for large ranges.
  — [Marketing API rate limiting](https://developers.facebook.com/docs/marketing-api/overview/rate-limiting), [Graph API rate limits](https://developers.facebook.com/docs/graph-api/overview/rate-limiting)
- **[D]** Production use requires `ads_read` (insights) and `ads_management` with Advanced Access via App Review, plus Marketing API **Standard Access** — [Authorization](https://developers.facebook.com/docs/marketing-api/overview/authorization)

### Gaps
- No concrete 2026 BUC numbers were found in this session's searches.

---

## 5. Google Ads (API, lead form webhooks, offline conversions)

### Takeaway
The Google Ads API is free, but it needs a **developer token** (from a manager/MCC account) plus OAuth. Token access levels are Explorer (2,880 ops/day), Basic (15,000 ops/day) and Standard (unlimited). Lead form assets push leads to a **webhook URL** carrying a shared `google_key`. Closed-loop reporting uses **offline click conversion import with GCLID** and/or **enhanced conversions for leads** (hashed email/phone). Complexity: **Medium–High** because of token approval and the OAuth/MCC model.

### Cited Findings
- **[V]** Access levels:
  - **Explorer**, added Oct 2025: up to 2,880 ops/day on production accounts, with some functionality restricted (e.g., account creation, Keyword Planner).
  - **Basic:** 15,000 ops/day.
  - **Standard:** unlimited, granted to large tools serving many users.
  - All levels are subject to system rate limits.
  — [Access levels](https://developers.google.com/google-ads/api/docs/api-policy/access-levels), [Explorer access blog (Oct 2025)](https://developers.google.com/ads/blog/posts/2025/10/explorer-access-is-now-available-for)
- **[D]** A test-account-only level exists before approval. Developer tokens are tied to a manager (MCC) account. Every request carries `developer-token` and `login-customer-id` (the MCC ID) headers. OAuth uses the `https://www.googleapis.com/auth/adwords` scope, which requires Google OAuth app verification. The API is free of charge — [Google Ads API – Get started](https://developers.google.com/google-ads/api/docs/get-started/introduction)
- **[V]** Lead form webhooks:
  - The payload includes `lead_id`, `form_id`, `campaign_id`, `gcl_id`, `google_key`, `is_test` and `user_column_data[]` (`column_id`, `string_value`).
  - **Validate `google_key`** against the value configured in Google Ads before processing.
  - Ignore unknown fields for forward compatibility.
  - The "Send test data" button sends a lead with `is_test:true`.
  — [Webhook implementation](https://developers.google.com/google-ads/webhook/docs/implementation), [Testing](https://developers.google.com/google-ads/webhook/docs/testing)
- **[D]** Offline conversions:
  - `ConversionUploadService.UploadClickConversions` takes a GCLID, conversion action, time and value.
  - Enhanced conversions for leads use hashed email/phone collected on the form.
  - GCLID conversions must be uploaded within 90 days of the click.
  — [Upload offline conversions](https://developers.google.com/google-ads/api/docs/conversions/upload-clicks), [Enhanced conversions for leads](https://developers.google.com/google-ads/api/docs/conversions/upload-identifiers)

### Inferences
- The webhook is per form and set up by the tenant in the Google Ads UI. The CRM gives each tenant a unique URL and key (`/hooks/google-ads/{tenantId}` plus a random `google_key`), so no OAuth is needed just to receive leads.
- OAuth plus a developer token is needed only for reporting and offline conversion upload. An MCC-based app with Basic access is likely enough at SMB scale.

### Gaps
- The current retry behaviour of lead form webhooks (count and timing) was not verified.

---

## 6. Google Forms

### Takeaway
There are two options:
- **(a) Forms API watches**, which send Pub/Sub notifications with **no response data**. The app then calls `responses.list`. Watches expire after 7 days and are throttled to one notification per 30s.
- **(b) An Apps Script `onFormSubmit` installable trigger** that POSTs to the CRM webhook. This is simpler for SMBs but per-form, owned by the user, and subject to Apps Script quotas.

Complexity: **Medium** for the API route, **Low** for the script route.

### Cited Findings
- **[V]** Watch event types are `SCHEMA` and `RESPONSES`.
- **[V]** The **only target is a Cloud Pub/Sub topic**. The app must grant `forms-notifications@system.gserviceaccount.com` publish rights on it.
- **[V]** Watches **expire after one week**, and `watches.renew()` extends them.
- **[V]** Watch limits:
  - 20 watches per project per form per event type;
  - 1 per end user;
  - 50 per form per event type across all projects.
- **[V]** Notifications contain only the form ID, watch ID and event type. **No response data**, so call `forms.responses.list()` filtered by timestamp.
- **[V]** At most **one notification per 30 seconds per watch**. Delivery is at least once and usually takes minutes.
- **[V]** A watch becomes `SUSPENDED` after persistent failures, and stops if the user revokes access or loses edit rights.
- — all from [Forms API push notifications](https://developers.google.com/workspace/forms/api/guides/push-notifications)
- **[D]** Forms API scopes: `forms.responses.readonly` is classified as sensitive or restricted (check the current classification), so a public multi-tenant app may need OAuth verification. Apps Script `onFormSubmit` installable triggers run with the owner's authorisation and can `UrlFetchApp.fetch()` to a webhook. Apps Script quotas cap daily URL fetch calls (20,000/day for consumer accounts) — [Apps Script triggers](https://developers.google.com/apps-script/guides/triggers/installable), [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas)

### Inferences
- For an Indian SMB CRM, ship a copy-paste Apps Script snippet (or a Google Workspace Add-on) that posts to a per-tenant signed URL. Offer the Forms API plus Pub/Sub later.

---

## 7. Website enquiry forms (embeddable, hosted, HTML POST)

### Takeaway
Offer three options: a hosted form page, an embeddable JS widget (iframe or script), and a raw `POST /api/public/forms/{formKey}` endpoint. Protection layers: CAPTCHA (Cloudflare Turnstile, reCAPTCHA v3 or hCaptcha) plus a honeypot field, per-IP and per-form rate limiting, strict CORS on the JSON endpoint, and capture of UTM parameters, GCLID/FBCLID and consent. Complexity: **Low–Medium**.

### Cited Findings
- **[D]** **Cloudflare Turnstile** has a free plan. Tokens are validated server-side via `https://challenges.cloudflare.com/turnstile/v0/siteverify`; a token is valid for 300s and single-use — [Turnstile docs](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
- **[D]** **reCAPTCHA v3** returns a 0.0–1.0 score that the server checks via `siteverify`. Google moved reCAPTCHA into Google Cloud with a free monthly assessment allotment (10,000/month as of the 2024–2025 change) and paid usage above it. **Verify current limits** — [reCAPTCHA docs](https://developers.google.com/recaptcha/docs/v3), [reCAPTCHA pricing/tiers](https://cloud.google.com/security/products/recaptcha)
- **[D]** **hCaptcha** has a free tier, with Pro/Enterprise paid — [hCaptcha docs](https://docs.hcaptcha.com/)
- **[D]** ASP.NET Core ships built-in rate-limiting middleware (`Microsoft.AspNetCore.RateLimiting`) with fixed window, sliding window, token bucket and concurrency policies, partitionable by IP or form key — [ASP.NET Core rate limiting](https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit)
- **[D]** India's **DPDP Act 2023** and the DPDP Rules (notified Nov 2025) require free, specific, informed consent with notice. Store a consent timestamp, the notice version and the purpose per submission — [MeitY DPDP](https://www.meity.gov.in/data-protection-framework)

### Inferences
- An honeypot field plus a minimum time-to-submit check catches most bots at zero cost. Turnstile is the free, privacy-friendly default.
- Capture `utm_*`, `gclid`, `gbraid`/`wbraid`, `fbclid` (also store it as `_fbc`), the landing page and the referrer in a first-party cookie, and submit them as hidden fields. These feed the Google and Meta offline conversions in sections 4 and 5.

### Gaps
- reCAPTCHA's free-tier numbers for 2026 were not re-verified.

---

## 8. Email (Gmail API, Microsoft Graph Mail, IMAP/SMTP, transactional ESPs, deliverability)

### Takeaway
Two-way inbox sync needs Gmail API and Microsoft Graph. **Gmail's restricted scopes (`gmail.readonly`, `gmail.modify`, full mail) require Google restricted-scope verification plus an annual CASA security assessment**, which is a major cost and timeline item. Graph Mail needs a multi-tenant Entra app, delta queries and subscriptions that must be renewed at least every 7 days (about 1 day if resource data is included). Outbound bulk or transactional mail should go through an ESP (SES is the cheapest at $0.10/1k à-la-carte) with SPF, DKIM and DMARC, meeting the Gmail/Yahoo 2024 bulk-sender rules. Complexity: **High** (inbox sync) and **Low–Medium** (ESP sending).

### Cited Findings
**Gmail API**
- **[V]** Apps using restricted scopes must complete restricted-scope verification and a **security assessment at least every 12 months**. `gmail.readonly` is restricted and `gmail.send` is sensitive. CASA is tiered by risk (user count, scopes) — [Restricted scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification), [Security assessment FAQ](https://support.google.com/cloud/answer/13465431)
- **[V, unverified cost]** A forum poster estimates assessments at "$10k+". No official 2026 CASA price was found. Requesting `gmail.modify` when only reading routes the app into a Tier 2 assessment ("weeks and real money") — [Google Cloud Community thread](https://security.googlecloudcommunity.com/google-security-operations-2/what-happened-to-local-app-gmail-api-access-7138), [Nylas scopes guide](https://developer.nylas.com/docs/cookbook/use-cases/build/google-oauth-scopes/)
- **[D]** Sync model:
  - `users.watch` targets a Pub/Sub topic and must be renewed at least every 7 days (Google recommends daily).
  - Notifications contain `emailAddress` and `historyId`; the app then calls `users.history.list(startHistoryId)`.
  - A 404 on an old history ID means a full sync is required.
  - Quota is 1,200,000,000 quota units/day per project and 15,000 units per user per minute. Method costs vary (e.g., `messages.get` = 5, `messages.send` = 100).
  — [Gmail push notifications](https://developers.google.com/gmail/api/guides/push), [Sync guide](https://developers.google.com/gmail/api/guides/sync), [Usage limits](https://developers.google.com/gmail/api/reference/quota)
- The Gmail API itself is free. Its cost is the compliance burden (CASA).

**Microsoft Graph Mail**
- **[V]** Outlook `message`, `event` and `contact` subscriptions last at most **10,080 min (under 7 days)**, or **1,440 min (under 1 day)** with resource data (rich notifications). Any requested expiry under 45 minutes is bumped to 45 min.
- **[V]** `notificationUrl` must be HTTPS. `clientState` (max 128 chars) is used to verify notifications. A `lifecycleNotificationUrl` receives `reauthorizationRequired`, `subscriptionRemoved` and `missed`. Message notification latency averages under 1 min, with a 3 min maximum.
- — both from [Graph subscription resource (updated 2026-09-17)](https://learn.microsoft.com/en-us/graph/api/resources/subscription?view=graph-rest-1.0)
- **[D]** On creation, Graph POSTs a `validationToken` query parameter that must be echoed as text/plain **within 10 seconds**. Use `/me/mailFolders/{id}/messages/delta` for incremental sync (`@odata.deltaLink`). Throttling returns 429 with `Retry-After`, and the Outlook limit is 10,000 requests per 10 minutes per app per mailbox — [Change notifications – webhook delivery](https://learn.microsoft.com/en-us/graph/change-notifications-delivery-webhooks), [Delta query for messages](https://learn.microsoft.com/en-us/graph/delta-query-messages), [Throttling limits](https://learn.microsoft.com/en-us/graph/throttling-limits)
- **[D]** For multi-tenant use, register an Entra app with "Accounts in any organizational directory and personal Microsoft accounts". Delegated `Mail.ReadWrite`, `Mail.Send` and `offline_access` are user-consentable unless the tenant admin restricts consent. Unverified publishers face consent restrictions, so complete **Publisher Verification** (requires an MPN/Partner Center ID). There is no paid assessment comparable to CASA. Microsoft 365 Certification is optional — [Publisher verification](https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview)

**IMAP/SMTP fallback**
- **[D]** Google and Microsoft have disabled basic-auth (password) IMAP/SMTP for most accounts. IMAP now needs XOAUTH2, which falls under the same OAuth scopes (`https://mail.google.com/` is restricted). Generic IMAP with app passwords remains viable for Zoho Mail and cPanel hosting mailboxes, which are common among Indian SMBs — [Google less secure apps](https://support.google.com/accounts/answer/6010255), [Microsoft basic auth deprecation](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/deprecation-of-basic-authentication-exchange-online)

**Transactional and bulk ESPs**
- **[V]** **Amazon SES:**
  - À-la-carte outbound is **$0.10 per 1,000 emails**, plus $0.12/GB of attachments, billed per recipient.
  - **New pricing plans (Essentials/Pro/Enterprise)** were introduced in Jul 2026. New accounts with no metered SES activity since 1 Jun 2025 start on Essentials from 21 Jul 2026, and can switch to à-la-carte.
  - A secondary source quotes Essentials at $0.16/1k (unverified).
  — [SES pricing](https://aws.amazon.com/ses/pricing/), [What's New Jul 2026](https://aws.amazon.com/about-aws/whats-new/2026/07/amazon-ses-pricing-plans/), [AWS blog](https://aws.amazon.com/blogs/messaging-and-targeting/introducing-amazon-simple-email-service-ses-pricing-plans/)
- **[D]** Event webhooks:
  - SES sends events (send, delivery, bounce, complaint, open, click) via configuration sets to SNS, EventBridge or Firehose.
  - SendGrid has the Event Webhook with a signed ECDSA option.
  - Postmark has bounce, delivery, open, click and spam-complaint webhooks, plus separate "message streams" for transactional vs broadcast mail.
  - Mailgun has webhooks signed with HMAC (timestamp + token).
  — [SES event publishing](https://docs.aws.amazon.com/ses/latest/dg/monitor-using-event-publishing.html), [SendGrid Event Webhook](https://www.twilio.com/docs/sendgrid/for-developers/tracking-events/event), [Postmark webhooks](https://postmarkapp.com/developer/webhooks/webhooks-overview), [Mailgun webhooks](https://documentation.mailgun.com/docs/mailgun/user-manual/tracking-messages/)
- **Gap:** Postmark, SendGrid and Mailgun 2026 pricing was not verified this session. SendGrid reportedly retired its permanent free plan in 2025 in favour of a time-limited trial (unverified).

**Deliverability rules**
- **[D]** Gmail and Yahoo requirements since Feb 2024 for bulk senders (5,000+ msgs/day to Gmail):
  - SPF **and** DKIM, plus DMARC (at least `p=none`) aligned with the From domain;
  - one-click unsubscribe (RFC 8058 `List-Unsubscribe-Post`), honoured within 2 days;
  - spam rate kept below 0.3% (target under 0.1%).
  — [Gmail sender guidelines](https://support.google.com/a/answer/81126), [Yahoo sender best practices](https://senders.yahooinc.com/best-practices/)
- **[D]** Apple Mail Privacy Protection (iOS 15+, 2021) pre-fetches remote images, which inflates open rates. Open tracking is therefore unreliable, so prioritise clicks and replies — [Apple MPP](https://support.apple.com/guide/iphone/use-mail-privacy-protection-iphf084865c7/ios)

### Inferences
- **MVP:** Microsoft Graph and generic IMAP/SMTP for inbox sync, plus Gmail **send-only** (`gmail.send` is sensitive: it needs verification but **not CASA**).
- **Later:** add full Gmail sync once the budget allows an annual CASA assessment.
- Alternatively use an aggregator such as Nylas or Unipile, which already holds Google verification, though at per-account cost.
- For tenants' marketing email, use per-tenant verified sending domains (SES `CreateEmailIdentity` plus DKIM CNAMEs), and keep campaign and transactional streams separate.

### Gaps
- An official CASA Tier 2/3 price list for 2026 was not found.
- Current 2026 prices for SendGrid, Postmark and Mailgun were not verified.

---

## 9. SMS (Twilio and India DLT providers)

### Takeaway
Commercial SMS to Indian numbers **requires TRAI DLT registration**:
- the business registers as a Principal Entity on an operator DLT portal;
- each sender **header** (6-character sender ID) is registered per category;
- each message **content template** is registered with variables.

Messages that don't match are blocked at scrubbing. Twilio works for India (about $0.083/segment, Nov 2026) but is far pricier than domestic aggregators (MSG91, Gupshup, Exotel, Kaleyra), which are DLT-native and quote in paise. Complexity: **Medium**, mostly operational (DLT onboarding per tenant).

### Cited Findings
- **[V]** DLT flow:
  1. Registration as Principal Entity.
  2. Assignment of header.
  3. Registration of content template.
  4. PE ID, header and Content (template) ID passed with every message to the telecom service provider (TSP).
  SMS that fail template scrubbing **are not delivered** — [TRAI Directions 20-08-2024](https://trai.gov.in/sites/default/files/Direction_20082024.pdf), [BSNL CoP Entities 13-11-2024](https://bsnl.co.in/opencms/export/finresult/CoP_Entities_13112024_FINAL.pdf)
- **[V]** A Nov 2025 TRAI direction concerns content-template variables and **pre-tagging of variables** (e.g., URL, number, callback-number types). More than 3 variables are allowed only on justified request — [TRAI Directions 18-11-2025](https://trai.gov.in/sites/default/files/2025-11/Directions_18112025_0.PDF), [TRAI PR 133/2025](https://trai.gov.in/sites/default/files/2025-11/PR_No.133_of_2025.PDF)
- **[V, secondary]** From 6 May 2025, operators append a category suffix (-P promotional, -S service, -T transactional, -G government) to sender headers — [Infobip DLT docs](https://www.infobip.com/docs/essentials/asia-registration/dlt-registration)
- **[D]** TRAI (Aug 2024 direction, effective Sept–Oct 2024) bars messages containing URLs, APKs or OTT links that are not whitelisted on DLT. URL whitelisting is now required — [TRAI Direction 20-08-2024](https://trai.gov.in/sites/default/files/Direction_20082024.pdf)
- **[V]** **Twilio India**:
  - outbound SMS **$0.0832 per segment**, for both international long codes and alphanumeric sender IDs;
  - failed-message fee $0.001;
  - volume discounts through sales;
  - "pricing current as of November 2026".
  — [Twilio SMS pricing India](https://www.twilio.com/en-us/sms/pricing/in)
- **[D]** Twilio webhooks: inbound messages and `StatusCallback` (queued/sent/delivered/undelivered/failed) are form-encoded POSTs signed with **`X-Twilio-Signature`** (HMAC-SHA1 of the URL plus sorted params, keyed with the Auth Token). Twilio offers a free trial with credit, then pay-as-you-go — [Twilio webhook security](https://www.twilio.com/docs/usage/webhooks/webhooks-security)
- **Indian providers (API style [D]; prices NOT verified this session):**
  - MSG91: REST with an `authkey` header and Flow/template IDs mapped to DLT template IDs; delivery-report webhooks — [MSG91 docs](https://docs.msg91.com/)
  - Gupshup Enterprise SMS: HTTP GET/POST API — [Gupshup docs](https://docs.gupshup.io/)
  - Exotel: REST with Basic auth (API key/token) and SMS DLT parameters `DltEntityId` and `DltTemplateId` — [Exotel SMS API](https://developer.exotel.com/api/sms)
  - Kaleyra: REST with an api-key header — [Kaleyra docs](https://developers.kaleyra.io/)
  - Domestic transactional SMS ballpark is about ₹0.12–0.25 per SMS (unverified market range; not confirmed from an official page this session).

### Inferences
- Each tenant must own their DLT PE ID, headers and templates; the CRM cannot share one across tenants. Store `dlt_entity_id`, `header` and `template_id` per tenant, and validate message text against the stored template before sending.
- Use a BYO-credentials model (the tenant pastes their MSG91 or Exotel key) to avoid reselling telecom services.

### Gaps
- Official current per-SMS prices for MSG91, Gupshup, Exotel and Kaleyra were not verified.
- Whether TRAI's 2025 variable pre-tagging is enforced at all operators by Dec 2026 was not confirmed.

---

## 10. Telephony (Twilio Voice, Exotel/Knowlarity/Ozonetel, Aircall/RingCentral)

### Takeaway
CTI pattern:
- **Click-to-call:** the CRM calls the provider API, which rings the agent first and then bridges to the customer.
- **Call-event webhooks** (ringing, answered, completed, recording URL) feed back into the CRM's activity timeline.

In India, domestic PSTN bridging is done by licensed operators. **Exotel, Knowlarity and Ozonetel** are the practical choice for Indian numbers. Twilio Voice suits international calls, and Aircall or RingCentral suit tenants already on those platforms. Complexity: **Medium**.

### Cited Findings
- **[D]** Twilio Programmable Voice:
  - calls are made via `POST /Calls` and controlled with TwiML (`<Dial>`, `<Record>`) or webhooks;
  - `StatusCallback` events are initiated, ringing, answered and completed;
  - `RecordingStatusCallback` delivers the recording URL;
  - requests are signed with `X-Twilio-Signature`.
  — [Twilio Voice API](https://www.twilio.com/docs/voice/api), [Call resource](https://www.twilio.com/docs/voice/api/call-resource)
- **[D]** India regulatory constraint: Twilio cannot provide Indian local numbers for domestic inbound/outbound PSTN in the usual way. Indian regulation restricts VoIP-to-PSTN interconnection, which is why Indian CRMs use Exotel and its peers — [Twilio India regulatory guidelines](https://www.twilio.com/en-us/guidelines/in/voice)
- **[D]** Exotel's Click-to-Call API is `POST /v1/Accounts/{sid}/Calls/connect` with `From` (agent), `To` (customer), `CallerId` (ExoPhone) and `StatusCallback`. The callback includes `RecordingUrl`, durations and status. Auth is Basic with API key and token — [Exotel Call API](https://developer.exotel.com/api/make-a-call-api)
- **[D]** Knowlarity (SuperReceptionist) and Ozonetel (CloudAgent) offer similar REST click-to-call and call-detail-record webhook/push APIs; Knowlarity uses an `x-api-key` plus `Authorization` — [Knowlarity developer](https://developer.knowlarity.com/), [Ozonetel API docs](https://ozonetel.com/developers/)
- **[D]** Aircall:
  - public REST API with Basic auth for single accounts, or OAuth for "Aircall Technology Partners" serving many accounts;
  - webhooks for `call.created`, `call.answered`, `call.ended` and so on;
  - rate limit of 60 requests/min per company.
  — [Aircall API](https://developer.aircall.io/api-references/)
- **[D]** RingCentral: REST with OAuth 2.0 (auth code with PKCE), Webhook subscriptions (validation-token header handshake), and rate-limit groups Light, Medium, Heavy and Auth — [RingCentral developer](https://developers.ringcentral.com/guide/basics/rate-limits)
- **[D]** Recording consent: there is no single Indian statute that specifically mandates call-recording consent for businesses. The DPDP Act 2023 treats recordings as personal data that need notice and lawful purpose. The common practice is an IVR disclosure ("this call may be recorded"). The US has two-party consent states (e.g., California). — [DPDP Act 2023 (MeitY)](https://www.meity.gov.in/data-protection-framework)

### Gaps
- 2026 per-minute prices for Exotel, Knowlarity and Ozonetel were not verified; these vendors are quote-based.
- Twilio Voice India pricing was not fetched.

---

## 11. Payment gateways (Razorpay, Stripe, PayPal)

### Takeaway
For India, **Razorpay** is the default: payment links, invoices, webhooks with HMAC signature and about 2% + GST. **Stripe** covers international payments (Payment Links, Checkout, signed webhooks, idempotency keys), but Stripe India is invite-only or restricted for new domestic accounts. **PayPal** suits cross-border. Each tenant connects their own merchant account, via OAuth/Partner APIs or pasted keys. Complexity: **Low–Medium**.

### Cited Findings
- **[V]** **Razorpay** standard pricing:
  - **2% + 18% GST** on most domestic methods, with no setup or AMC fee;
  - international cards about 3% + GST.
  - Promotion: a 90-day waiver of the 2% fee for accounts activated on or after 1 Jul 2026, capped at ₹5 lakh GMV (GST still payable).
  — [Razorpay pricing explained](https://razorpay.com/blog/razorpay-payment-gateway-pricing-explained/), [Razorpay pricing page](https://razorpay.com/pricing/)
- **[D]** Razorpay webhooks:
  - The **`X-Razorpay-Signature`** header is an HMAC-SHA256 of the raw body, keyed with the webhook secret.
  - Events include `payment.captured`, `payment_link.paid`, `order.paid` and `refund.processed`.
  - Retries continue with exponential backoff for up to 24h, and the webhook is disabled after repeated failures.
  - Payment Links API: `POST /v1/payment_links`.
  - For multi-tenant, Razorpay **Partners (OAuth / sub-merchant)** lets a platform act on tenants' accounts.
  — [Razorpay webhooks](https://razorpay.com/docs/webhooks/), [Validate webhook](https://razorpay.com/docs/webhooks/validate-test/), [Payment Links API](https://razorpay.com/docs/api/payments/payment-links/), [Razorpay Partners OAuth](https://razorpay.com/docs/partners/technology-partners/onboard-businesses/integrate-oauth/)
- **[V]** **Stripe India**: about 2% for Indian-issued cards and 3% for international cards, plus 2% if currency conversion applies. Locale variants of the page differ, so verify — [Stripe India pricing](https://stripe.com/in/pricing)
- **[D]** Stripe:
  - webhooks are signed with the `Stripe-Signature` header (timestamp plus HMAC-SHA256 v1, with a 5-minute tolerance by default);
  - retries run for up to 3 days with exponential backoff;
  - `Idempotency-Key` headers apply to POSTs, with keys retained for 24h;
  - Stripe Connect (Standard/Express) is the route for platforms.
  - India restriction: since 2024 Stripe accepts Indian businesses only via invite and focuses on export/international payments.
  — [Stripe webhooks](https://docs.stripe.com/webhooks), [Idempotent requests](https://docs.stripe.com/api/idempotent_requests), [Stripe Connect](https://docs.stripe.com/connect)
- **[D]** PayPal: REST APIs with OAuth client credentials, webhooks verified via `POST /v1/notifications/verify-webhook-signature` or cert-based verification, and PayPal Commerce Platform for platforms — [PayPal webhooks](https://developer.paypal.com/api/rest/webhooks/)
- All three are free to integrate, with fees charged per transaction only and sandbox modes available.

### Gaps
- Whether Stripe India onboarding is still invite-only in Dec 2026 was not verified.
- PayPal India fees were not fetched.

---

## 12. Accounting (QuickBooks Online, Xero, Zoho Books, Tally)

### Takeaway
**API pricing changed materially in 2025–2026:**
- **Intuit App Partner Program** (from 28 Jul 2025): Builder is free with 500k CorePlus credits/month (hard cap); Silver costs $300/month for 1M credits; Gold and Platinum cost more. **Core** (write) calls are uncapped.
- **Xero** moved to tiered developer pricing from 2 Mar 2026: Starter (5 connections, free), Core, Plus, Advanced, Enterprise, each with egress allowances. Xero App Store billing is retired.
- **Zoho Books** is free to integrate, with org-plan-based daily call limits.
- **Tally** (dominant in Indian SMBs) has no cloud API. It integrates via XML-over-HTTP to TallyPrime running on the customer's PC, or ODBC, which requires a local connector or agent.

Complexity: QBO and Xero **Medium**, Zoho **Low–Medium**, Tally **High**.

### Cited Findings
**QuickBooks Online**
- **[V]** The Intuit App Partner Program has four tiers: Builder, Silver, Gold and Platinum. Tier placement depends on adoption and integration depth.
  - **Builder** has no platform fee and includes **500,000 CorePlus API credits/month**. Calls above that are **blocked**, and Premium APIs are unavailable.
  - **Silver** costs **$300/month** for 1M CorePlus credits, plus usage fees above that and Premium APIs.
  - Gold is about $1,700/month and Platinum about $4,500/month (third-party figures, **unverified**).
  - Core APIs are uncapped on all tiers. Fees started 28 Jul 2025.
  — [Intuit App Partner Program FAQ](https://developer.intuit.com/app/developer/qbo/docs/get-started/partner-faq), [Intuit press release 28 Jul 2025](https://investors.intuit.com/_assets/_08ee5483ec4c057568cc8774f3fd6aad/intuit/news/2025-07-28_Intuit_Launches_New_App_Partner_Program_to_Drive_1261.pdf), [Apideck summary](https://radar.apideck.com/blog/quickbooks-api-pricing-and-the-intuit-app-partner-program), [Premium APIs](https://developer.intuit.com/app/developer/qbo/docs/learn/premium-apis)
- **[D]** QBO API mechanics:
  - Auth is OAuth 2.0 (authorization code). Access tokens last 1h; refresh tokens rotate and were moved to a fixed 5-year maximum validity in 2025 — verify.
  - Webhooks are signed with `intuit-signature` (HMAC-SHA256 with the verifier token) and only signal entity IDs and operations. Fetch details or use **Change Data Capture** (`/cdc?entities=...&changedSince=`, lookback up to 30 days).
  - Rate limit: 500 requests/min per realm (company) and 10 concurrent requests.
  - Publishing to the QuickBooks App Store requires a security review.
  — [QBO webhooks](https://developer.intuit.com/app/developer/qbo/docs/develop/webhooks), [CDC](https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/change-data-capture), [Rate limits](https://developer.intuit.com/app/developer/qbo/docs/learn/rest-api-features#limits-and-throttles)
- Intuit does not sell QBO India; it exited India in 2023. QBO is therefore relevant only to non-Indian tenants — **[D]** [QuickBooks India discontinuation](https://quickbooks.intuit.com/in/)

**Xero**
- **[V]** Developer partner plans:
  - Five tiers: **Starter, Core, Plus, Advanced, Enterprise**, with connection limits of **5, 50, 1,000, 10,000 and unlimited**.
  - Fees range from $0 (Starter) to about AUD 895/month (Advanced); Enterprise is negotiated.
  - Egress allowances: Core 10 GB/month, Plus 50 GB, Advanced 250 GB. Overage is **AUD 2.40/GB**.
  - Daily rate limit: **5,000 calls/day per organisation** on all tiers except Starter (1,000/day).
  - Timeline: effective for new apps on **2 Mar 2026**; existing apps migrated from mid-March 2026. Partners were asked to move customers off Xero App Store billing to their own billing by 30 Jun 2026.
  — [Xero Partner Plans](https://developer.xero.com/pricing), [Xero pricing & policy FAQ](https://developer.xero.com/faq/pricing-and-policy-updates), [Accounting Today](https://www.accountingtoday.com/news/xero-shifts-to-tiered-pricing-model-for-developers), [CFOtech](https://cfotech.com.au/story/xero-to-retire-app-store-billing-shift-to-api-tiers)
- **[D]** Xero mechanics:
  - OAuth 2.0 with PKCE or code flow. Access tokens last 30 min; refresh tokens last 60 days.
  - Tenants are selected via the `xero-tenant-id` header.
  - Rate limits: 60 calls/min per tenant, 5 concurrent, and 10,000/min app-wide.
  - Webhooks are signed with `x-xero-signature` (HMAC-SHA256) and require an "intent to receive" validation.
  - Incremental sync uses the `If-Modified-Since` header.
  — [Xero OAuth2](https://developer.xero.com/documentation/guides/oauth2/overview/), [Rate limits](https://developer.xero.com/documentation/guides/oauth2/limits/), [Webhooks](https://developer.xero.com/documentation/guides/webhooks/overview/)

**Zoho Books (popular in India)**
- **[D]** Zoho Books:
  - Auth is Zoho OAuth 2.0 with data-centre-specific domains (`.in`, `.com`, `.eu`, ...). Indian tenants use `accounts.zoho.in` / `www.zohoapis.in`.
  - `organization_id` is required as a parameter.
  - Rate limit: 100 requests/min per org, with daily limits by plan (Free 1,000; Standard 2,000; Professional 5,000; Premium 10,000 per day). Verify these figures.
  - Webhooks are configured via workflow rules.
  - The API is free.
  — [Zoho Books API](https://www.zoho.com/books/api/v3/introduction/), [API call limits](https://www.zoho.com/books/api/v3/introduction/#api-call-limit)

**Tally (TallyPrime)**
- **[D]** TallyPrime exposes an **XML over HTTP** server on the local machine (default port 9000) for import (vouchers, ledgers) and export (reports), plus an ODBC interface. There is no Tally-hosted cloud API. TallyPrime also supports JSON in newer releases (4.0+). Integration requires a desktop or on-prem agent, or a tunnel to the machine running Tally — [TallyHelp – Integration with TallyPrime](https://help.tallysolutions.com/integrate-with-tallyprime/), [Tally XML integration](https://help.tallysolutions.com/developer-reference/integration-using-xml-interface/)

### Inferences
- **India-first priority:** (1) Zoho Books; (2) a Tally connector agent (a small .NET Windows service polling a CRM queue and posting XML to `localhost:9000`); (3) Xero and QBO for international tenants.
- QBO Builder's 500k CorePlus credits/month is likely enough early on if reads use CDC rather than polling. Model the CorePlus vs Core call split before choosing a tier.
- Xero Starter's 5-connection cap means **any multi-tenant production use requires a paid Xero tier**.

### Gaps
- Official Xero tier prices in AUD were not directly fetched; the figures come from press summaries.
- Exact Intuit Gold/Platinum fees and CorePlus overage rates are unverified.
- Zoho Books 2026 limits were not re-verified.

---

## 13. Calendar (Google Calendar, Microsoft Graph Calendar, CalDAV/ICS)

### Takeaway
- **Google Calendar:** `events.watch` channels (webhook pings with no payload) plus `syncToken` incremental sync.
- **Graph:** event subscriptions (at most 7 days, 1 day with resource data) plus `calendarView/delta`.
- **CalDAV and ICS feeds:** fallback for iCloud and others.

Google Calendar scopes are **sensitive, not restricted**: OAuth verification is needed but no CASA. Complexity: **Medium**.

### Cited Findings
- **[D]** Google Calendar:
  - `events.watch` creates a channel. The HTTPS webhook receives headers (`X-Goog-Channel-ID`, `X-Goog-Resource-State`: sync/exists/not_exists, `X-Goog-Channel-Token`) **without event data**, so the app calls `events.list` with `syncToken`.
  - A **410 Gone** means the full sync must be redone.
  - Channels expire (default about 1 week), there is no renew call, and an overlapping new channel must be created.
  - Quota is 1,000,000 queries/day per project, with per-user per-minute limits.
  — [Push notifications](https://developers.google.com/calendar/api/guides/push), [Sync resources efficiently](https://developers.google.com/calendar/api/guides/sync), [Quota](https://developers.google.com/calendar/api/guides/quota)
- **[D]** `calendar.events` and `calendar` scopes are classified as **sensitive**: they need brand and app verification but not a CASA assessment — [OAuth scopes – Calendar](https://developers.google.com/calendar/api/auth)
- **[V]** Graph `event` subscriptions last at most 10,080 min (under 7 days), or 1,440 min with resource data. Calendar notification latency averages under 1 min, with a 3 min maximum — [Graph subscription resource](https://learn.microsoft.com/en-us/graph/api/resources/subscription?view=graph-rest-1.0)
- **[D]** Graph uses `/me/calendarView/delta?startDateTime=&endDateTime=` for incremental sync (`deltaLink`) — [event: delta](https://learn.microsoft.com/en-us/graph/api/event-delta)
- **[D]** CalDAV (RFC 4791) and iCalendar (RFC 5545). iCloud requires an app-specific password for CalDAV. A read-only ICS feed URL is the simplest option for publishing CRM meetings outward — [RFC 4791](https://www.rfc-editor.org/rfc/rfc4791), [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545)

---

## 14. Other CRMs (migration and sync: HubSpot, Salesforce, Zoho CRM, Pipedrive; CSV baseline)

### Takeaway
Migration should be **pull-once with incremental top-up**:
- OAuth into the source CRM;
- bulk-export objects (Salesforce Bulk API 2.0 query jobs, the HubSpot CRM v3 list/search/exports API, Zoho CRM Bulk Read, Pipedrive v2 cursor endpoints);
- map fields and dedupe.

CSV import with a field-mapping UI is the mandatory baseline, since most SMBs export to Excel. Complexity: **Medium** per source, **High** for a generic mapper.

### Cited Findings
- **[V]** HubSpot rate limits:
  - burst (per 10s) and daily, by account tier;
  - 429 responses carry `policyName` SECONDLY or DAILY;
  - the Search API has stricter limits;
  - versioned paths (e.g., `2026-03`) now exist.
  The "110 req/10s for public OAuth apps" figure **could not be confirmed** — [HubSpot usage guidelines](https://developers.hubspot.com/docs/developer-tooling/platform/usage-guidelines), [API usage details](https://developers.hubspot.com/docs/api/usage-details)
- **[D]** HubSpot uses OAuth 2.0 public apps; marketplace listing has requirements (e.g., minimum active installs). CRM Exports API covers bulk; Imports API covers loading — [HubSpot OAuth](https://developers.hubspot.com/docs/api/oauth-quickstart-guide), [Exports API](https://developers.hubspot.com/docs/api/crm/exports)
- **[V]** Pipedrive uses **token-based rate limiting**:
  - a daily token budget based on seats and plan;
  - per-endpoint token costs;
  - burst limits per token;
  - **v2 endpoints cost fewer tokens**.
  — [Pipedrive rate limiting](https://pipedrive.readme.io/docs/core-api-concepts-rate-limiting), [Optimizing API usage](https://pipedrive.readme.io/docs/guide-for-optimizing-api-usage)
- **[D]** Salesforce:
  - REST plus **Bulk API 2.0** (`/jobs/query` returns CSV results in chunks), with OAuth 2.0 via an External Client App or Connected App.
  - Daily API request limits per org depend on edition and licences (e.g., Enterprise base 100,000 plus per-licence additions).
  - Bulk API 2.0 limit: 15,000 batches/day for ingest; query results are paged by locator.
  - API access is **not available on Essentials/Starter editions without an add-on**, so check the edition.
  — [Bulk API 2.0](https://developer.salesforce.com/docs/atlas.en-us.api_asynch.meta/api_asynch/bulk_api_2_0.htm), [API request limits](https://developer.salesforce.com/docs/atlas.en-us.salesforce_app_limits_cheatsheet.meta/salesforce_app_limits_cheatsheet/salesforce_app_limits_platform_api.htm)
- **[D]** Zoho CRM uses OAuth 2.0 with DC-specific domains. Credits-based API limits per 24h depend on edition and licences. The **Bulk Read API** gives async CSV export of up to 200k records per job. Notification APIs serve as webhooks — [Zoho CRM API limits](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html), [Bulk Read](https://www.zoho.com/crm/developer/docs/api/v8/bulk-read/overview.html)
- **[D]** All of these APIs are free to call; the source CRM's subscription tier governs access and limits.

---

## 15. Integration-platform strategy (Zapier, Make, n8n; outbound webhooks and a public REST API)

### Takeaway
The cheapest way to cover the long tail is a **public REST API (API keys / OAuth2) plus outbound signed webhooks** (lead.created, deal.stage_changed, and so on), then thin connectors on Zapier, Make and n8n. Publishing is free on all three, though each has a review process. Complexity: **Medium** (API and webhooks), **Low** per connector after that.

### Cited Findings
- **[D]** Zapier Developer Platform:
  - free to build;
  - private apps can be shared by invite link;
  - public listing requires Zapier review and meeting the integration publishing requirements (user and active-Zap thresholds before leaving beta);
  - supports OAuth2, API key and session auth;
  - REST Hook subscribe/unsubscribe is preferred over polling.
  — [Zapier Platform docs](https://docs.zapier.com/platform/home), [Publishing requirements](https://docs.zapier.com/platform/publish/integration-publishing-requirements)
- **[D]** Make (formerly Integromat) Custom Apps: free to build, can be shared privately, and public apps go through Make's approval — [Make Custom Apps docs](https://developers.make.com/custom-apps-documentation)
- **[D]** n8n: community nodes are npm packages (`n8n-nodes-*`) that self-hosted users can install. Verified community nodes go through n8n review to appear on n8n Cloud — [n8n community nodes](https://docs.n8n.io/integrations/creating-nodes/)
- **[D]** Industry-standard outbound webhook signing follows the Standard Webhooks spec: `webhook-id`, `webhook-timestamp` and `webhook-signature` (HMAC-SHA256), with retries using exponential backoff — [Standard Webhooks spec](https://www.standardwebhooks.com/)

### Inferences
**Cross-cutting design recommendations for ASP.NET Core and PostgreSQL**
- **Inbound webhook gateway.** A single ingress per provider (`/hooks/{provider}`) that:
  - verifies the signature against the **raw body** (enable buffering);
  - writes to an `inbound_events` table (provider, external_event_id UNIQUE, tenant_id, payload jsonb, received_at, processed_at);
  - returns 200 fast;
  - processes asynchronously with a hosted service or queue.

  This covers Meta's 36h retries, Stripe's 3-day retries and Razorpay's 24h retries, along with their duplicates and out-of-order delivery.
- **Connection model.** An `integration_connections` table holds tenant_id, provider, external_account_id (WABA ID, Page ID, realmId, Xero tenantId, Google sub), encrypted tokens (ASP.NET Data Protection or KMS envelope), scopes, expiry, status and last_sync_cursor (historyId, syncToken, deltaLink, CDC timestamp).
- **Renewal scheduler.** Jobs for:
  - Gmail watch (renew daily, expires after 7d);
  - Graph subscriptions (under 7d, or under 1d with resource data);
  - Google Calendar channels (about 7d);
  - Forms watches (7d);
  - refresh-token rotation (QBO, Xero).
- **Verification and compliance as long-lead items.** Meta business verification plus App Review plus Tech Provider; Google OAuth verification (with CASA if Gmail restricted scopes are used); the Google Ads developer token; Microsoft Publisher Verification; Intuit and Xero tier selection; per-tenant DLT onboarding guidance.

### Gaps
- Current Zapier public-listing thresholds and Make's approval criteria were not re-verified for 2026.
