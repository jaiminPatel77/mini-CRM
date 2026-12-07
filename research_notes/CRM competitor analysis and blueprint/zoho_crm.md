# Zoho CRM (Zoho Corporation): Feature Dossier for a Competing Multi-Tenant CRM (research as of Dec 2026)

Method note: Sources are mainly Zoho's official pages, fetched Dec 2026: the pricing page, the edition comparison page, API v8 docs, and help.zoho.com KB articles. The old zoho.com/crm/help/* URLs now return 301 redirects to help.zoho.com/portal/en/kb/crm/... The official pricing pages (zohocrm-pricing.html and /en-us/) render per-user prices with JavaScript, so the fetcher did not see the USD figures. USD prices therefore come from third-party aggregators and are marked as such. Some comparison-page values were extracted from flattened table text and mapped to editions by column position. Where noted, verify them against the comparison PDF ("Download as PDF" on zoho.com/crm/comparison.html). Edition codes used below: F = Free, S = Standard, P = Professional, E = Enterprise, U = Ultimate.

## Pricing and edition packaging

### Takeaway
Zoho CRM has five editions: Free (3 users), Standard, Professional, Enterprise and Ultimate. Third-party sources put USD prices at about $14/$23/$40/$52 per user per month billed annually, or $20/$35/$50/$65 billed monthly. Zoho's comparison page shows INR prices of ₹800/₹1,400/₹2,400/₹2,600 per user per month billed annually. Capability is gated mostly through numeric limits per edition, not only through feature on/off switches.

### Cited Findings
- Free is "Free forever for 3 users". Annual plans save "up to 34%". The currency selector covers USD, INR, EUR, GBP, JPY, SGD, AUD, AED, SAR, MXN, ZAR, NGN, KES, SEK, EGP and CAD, and local taxes (VAT/GST) are added. Paid editions have free trials. The CRM Plus Starter bundle starts at $20/user/month. — [Zoho CRM pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- Feature bullets by edition on the pricing page:
  - **Free:** contact management, follow-up reminders, workflow automation, up to 10 custom email templates, tasks/meetings/calls, data import, export up to 10 times, standard reports, APIs at 5,000 calls/day, mobile apps.
  - **Standard adds:** email integration and mass email, built-in calling, multiple pipelines, calendar integration, web forms, sales forecasting, data enrichment, custom modules, HIPAA compliance, Gmail/Outlook integration, Slack/Zoom/Teams.
  - **Professional adds:** AI agents, process management (Blueprint), inventory management, predictive intelligence, unlimited reports, CPQ, custom portals, customer journeys, web-to-case forms, customer portals, Google Ads, QuickBooks.
  - **Enterprise adds:** "Build apps with Vibe", multi-team management across territories, reporting hierarchy, custom buttons and functions, extended field types, sequential data collection, approval processes, account-based marketing, developer sandbox, field-level encryption, extended AI. KSA data centre mentioned.
  - **Ultimate adds:** "Enhanced feature limits", consulting, migration assistance, custom AI/ML via QuickML, data preparation.
  - Source: [Zoho CRM pricing](https://www.zoho.com/crm/zohocrm-pricing.html); same content at [en-us pricing](https://www.zoho.com/en-us/crm/zohocrm-pricing.html)
- INR prices per user per month, billed annually: Standard ₹800, Professional ₹1,400, Enterprise ₹2,400, Ultimate ₹2,600 (mapped by column position). — [Zoho CRM comparison](https://www.zoho.com/crm/comparison.html)
- USD prices from third parties:
  - Annual billing: $14 (S), $23 (P), $40 (E), $52 (U).
  - Monthly billing: $20, $35, $50, $65.
  - A G2 listing dated April 2026 shows the same annual prices. Capterra lists only four plans.
  - Source: [G2](https://www.g2.com/products/zoho-crm/pricing); [Capterra](https://www.capterra.com/p/155928/Zoho-CRM/pricing/); [markaicode, Nov 2026](https://markaicode.com/pricing/zoho-crm-pricing/)
- Extra team user licences are sold through the Zoho Store Add-ons page, with no prices shown. Extra API credits are pay-as-you-go, bought by the super-admin from the API Dashboard and billed monthly. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html); [API limits v8](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)
- Bundles: CRM Plus Starter and Enterprise add Desk, SalesIQ, Campaigns, Social, Survey, Projects and Analytics. CRM Plus Enterprise adds Marketing Automation, webinars, events, landing pages and brand studio. Bigin Express is a lighter pipeline CRM. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)

### Inferences
- The USD prices ($14/$23/$40/$52) are consistent across multiple aggregators and with Zoho's long-standing pricing, but I could not verify them on the official page in this session because the prices load with JavaScript.
- The INR ratio between Ultimate (₹2,600) and Enterprise (₹2,400) is much narrower than the USD ratio ($52 vs $40). Either regional pricing differs, or the positional mapping is off.

### Gaps
- Official USD figures could not be seen on Zoho's page.
- Add-on prices (storage, extra backups, portal users beyond free invites, Zia token usage) are not listed on the pricing page.

## Platform limits by edition (comparison page summary)

### Takeaway
Nearly every automation and customization object has a per-edition quota. A competitor should model quotas as data (an edition-to-limits table), the way Zoho does.

### Cited Findings
All values are from [Zoho CRM comparison](https://www.zoho.com/crm/comparison.html) and were partly mapped by column position. Order is F / S / P / E / U; "–" means not available.

**Data, storage and schema**

| Limit | F | S | P | E | U |
|---|---|---|---|---|---|
| Custom modules | – | 10 | 25 | 200 | 500 |
| Custom fields per module | – | 10 | 155 | 300 | 500 |
| Page layouts per module | – | – | 1 | 3 | 6 |
| File storage | 1 GB | 1 GB + 512 MB/user | 1 GB + 512 MB/user | 1 GB + 1 GB/user | 5 GB + 1 GB/user |
| Data storage (1–200 users) | 5,000 records (10 MB) | 100,000 records (200 MB) | 10 GB | 10 GB | 10 GB |
| Import per batch | 1,000 | 20,000 | 50,000 | 100,000 | 200,000 |

**Automation**

| Limit | F | S | P | E | U |
|---|---|---|---|---|---|
| Workflow rules per module (active) | 10 (5) | 30 (15) | 80 (40) | 125 (75) | 150 (100) |
| Webhook calls/day | – | 25k | 50k | 500k | 1M |
| Assignment rules per module | – | 10 rules / 20 entries | 20 / 20 | 50 / 100 | 50 / 100 |
| Validation rules per layout | – | – | 5 | 10 | 25 |
| Layout rules per layout | – | – | – | 10 | 10 |
| Blueprints | – | – | 3 | 50 | 100 |
| Approval processes (active per module, 5 rules/process) | – | – | – | 10 | 50 |
| Review processes per module | – | – | – | 5 | 10 |
| Scoring rules | – | 1/layout, 10 criteria | 1/layout, 20 criteria | 5/layout, 30 criteria | 5/layout, 50 criteria |
| Cadences per module (active; max follow-ups) | – | 20 (10; 18) | 40 (20; 40) | 60 (30; 70) | 70 (50; 90) |
| Email parsers (active) | – | – | – | 20 (10) | 40 (20) |
| CommandCenter active journeys | – | – | 1 | 5 | 5 |
| Custom schedules per org | – | – | – | 30 | 50 |

Workflow rules are also capped org-wide at 2,500, with 2,000 active.

**Developer and UI extensions**

| Limit | F | S | P | E | U |
|---|---|---|---|---|---|
| Custom buttons per module | – | – | 1 | 50 | 250 |
| Function credits (max) | – | 15k | 20k | 400k | Unlimited |
| Widgets | – | – | 50 | 200 | 200 |
| Kiosks | – | 2 | 7 | 25 | 50 |
| Wizards | – | 10 | 10 | 25 | 50 |
| Canvas | – | 50 list views/module, 25 detail/form/print views/module (same for P/E/U) | | | |
| Web forms per module | 1 | 5 | 10 | 20 | 100 |

**Access control and organization**

| Limit | F | S | P | E | U |
|---|---|---|---|---|---|
| Roles | 2 | 5 | 25 | 250 | 500 |
| Profiles | 2 | 5 | 15 | 25 | 200 |
| Groups | – | 20 | 30 | 50 | 250 |
| Territories | – | – | – | 150 | 250 |
| Data sharing rules per module (criteria-based) | – | – | – | 25 (10) | 100 (15) |
| Encrypted fields per module | – | – | – | 10 | 20 |
| Sandboxes | – | – | – | 3 config + 2 config&data | 7 config + 3 config&data |

**Sales, communication and reporting**

| Limit | F | S | P | E | U |
|---|---|---|---|---|---|
| Pipelines | default only | 5 | 10 | 20 | 50 |
| Kanban views | 1 (Deals/Activities only) | 5 | 5 | 5 | 10 |
| Forecasts | – | 5 | 10 | 15 | 20 |
| Active currencies | – | 5 | 10 | 25 | 50 |
| CPQ product configurations | – | – | 10 | 50 | 100 |
| Mass email per day per org | – | 250 | 500 | 1,000 | 2,000 |
| Custom email templates | 10 | 100 | unlimited | unlimited | unlimited |
| Custom reports | – | 100 | unlimited | unlimited | unlimited |
| Scheduled reports | – | 100 | 100 | 100 | 200 |
| Detailed report exports/day | – | 200 | 200 | 200 | 300 |
| Data backups/month | – | 2 | 2 | 2 | 4 |
| Portal free invites | – | – | 1,000 | 1,000 | 1,000 |

**Zia (AI) quotas**

| Limit | F | S | P | E | U |
|---|---|---|---|---|---|
| Zia Scores | – | – | 5/org | 5/org | 10/org |
| Field prediction | – | – | 2/org | 2/org | 20/org |
| Churn prediction | – | – | – | 2/org | 20/org |
| Zia Vision | – | – | 1/org | 1/org | 20/org |
| Anomaly trends | – | – | – | 10/org + 1/user (max 50) | 10/org + 2/user (max 100) |
| Data enrichment | – | 500 records/user, max 50,000 | same | same | 2,000/user, max 50,000 |

### Inferences
- Standard's 100,000-record / 200 MB data cap is a strong upsell lever. From Professional upward the cap is 10 GB.

### Gaps
- Several rows lost their checkmarks in text extraction: Client Script, macros, field-level security, IP restrictions, audit log, login history, email tracking, HIPAA, cases/solutions, quotes/SO/invoices/PO, price books, record-level sharing, WhatsApp/telephony. Their per-edition availability is unconfirmed from this source.

## A. Lead management

### Takeaway
Leads are a native module. Capture is native through web forms (S+), email parser (E+), import and API. Ownership is set by native assignment rules (round-robin across selected users, with an optional availability check and a default-user fallback). Scoring rules are native (S+), Zia scores need P+, enrichment is native (S+), and lead conversion uses a configurable field-mapping table.

### Cited Findings
- **Assignment rules**
  - Modules: Leads, Contacts, Accounts, Deals, Tasks, Cases, custom modules and team modules.
  - Configured at Setup > Automation > Assignment in six steps: (1) module, name and description; (2) all records or criteria, with up to 25 criteria per rule entry, field-vs-value or field-vs-field comparisons, and no encrypted fields; (3) assign by category (users, roles or groups; with multiple users, records go "in round-robin order") or by condition (e.g. country to rep), or use Zia-suggested owners, which needs 6 months of data and activity; (4) optional availability check on online status (web login, which can lag up to 5 minutes), shift timing, or both; (5) optional follow-up task for the assignee; (6) a default user.
  - Triggers: import, web form and API only. Rules do not run for manually created records.
  - If the target user is offline, off-shift, deactivated or deleted, the record goes to the default user. Unconfirmed users never get ownership.
  - Default-user sources: the user who started the import, the API token owner, or the web form rule creator (falling back to the super admin).
  - Rule entries are ordered by drag-and-drop.
  - Source: [Set assignment rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/assignment-rules/articles/set-assignment-rules)
- **Assignment rule limits:** S 10 rules/20 entries; P 20/20; E and U 50/100 per module. — [Comparison](https://www.zoho.com/crm/comparison.html)
- **Web forms:** F 1, S 5, P 10, E 20, U 100 forms per module. **Email parser:** E has 20 parsers (10 active), U has 40 (20 active). **Import:** batch limits as in the limits table. — [Comparison](https://www.zoho.com/crm/comparison.html)
- **Scoring rules:** S 1 rule per layout with 10 criteria, up to U 5 rules per layout with 50 criteria. Workflow rules can trigger on score increase, decrease or update. — [Comparison](https://www.zoho.com/crm/comparison.html); [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- **Zia scores:** these analyse record fields, related data, sales signals and integrated products to score likelihood of conversion, and recalculate when inputs change. Quota is 5/org on P and E, 10 on U. — [AI features](https://www.zoho.com/crm/ai-features-in-zoho-crm.html); [Comparison](https://www.zoho.com/crm/comparison.html)
- **Data enrichment (Zia):** pulls location, phone and social profiles from the web and from email signatures. Quota is 500 records/user (max 50,000) on S, P and E, and 2,000 records/user on U. — [AI features](https://www.zoho.com/crm/ai-features-in-zoho-crm.html); [Comparison](https://www.zoho.com/crm/comparison.html)
- **Lead conversion mapping:** set at Setup > Customization > Modules and Fields > Leads > Module Settings > Lead Conversion Mapping. Mapping is type-restricted (text to text, picklist to similar picklist). Mass conversion applies no field mapping. — [Converting leads](https://help.zoho.com/portal/en/kb/crm/sales-force-automation/leads/articles/convert-leads)
- **Duplicate check during conversion:** order is unique fields in Contacts, then unique fields in Accounts, then Email in Contacts, Account Name in Accounts, then Contact Name in Contacts. A field is checked only if it is mapped. — [Converting leads](https://help.zoho.com/portal/en/kb/crm/sales-force-automation/leads/articles/convert-leads)
- **Conversion via API:**
  - The convertLead API runs an email duplicate check and does not convert if a matching email exists. A `DUPLICATE_DATA` error is raised on a unique-field clash.
  - The Lead Conversion Options API returns matching existing Contacts, Accounts and Deals so the lead can be linked to them.
  - Credit cost: 5 per Convert Lead call, 200 per Mass Convert.
  - Source: [Convert Lead API v8](https://www.zoho.com/crm/developer/docs/api/v8/convert-lead.html); [Kaizen #137](https://help.zoho.com/portal/en/community/topic/kaizen-137-lead-conversion-using-zoho-crm-apis); [API limits](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)
- **Workflow conversion:** a workflow "Convert" action can convert leads into contacts, accounts or deals and carry tags forward. It requires criteria and runs last among a rule's actions. Scheduled actions are cancelled when a lead is converted. — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- **Nurturing:** cadences (sequenced follow-ups) are available on S+: S 20 cadences per module, 10 active, max 18 follow-ups, up to U 70/50/90. — [Comparison](https://www.zoho.com/crm/comparison.html)
- **Follow-up reminders:** included in Free. **Validation rules:** P 5, E 10, U 25 per layout. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html); [Comparison](https://www.zoho.com/crm/comparison.html)

### Inferences
- The documented round-robin is a simple rotation across the selected users. No weighting or load-based distribution is described.
- When the target user is unavailable, the documentation describes a fallback to the default user, not to the next user in the rotation.

### Gaps
- What happens when no assignment rule entry matches is not documented in the article.
- Lead status/lifecycle picklist defaults and the source-tracking mechanics were not researched in this session.
- Whether round-robin skips unavailable users or falls back to the default user is undocumented.

## B. Contacts and accounts

### Takeaway
Contacts, Accounts and custom modules are native. Dedup uses unique-field duplicate checks plus a per-module De-duplicate (merge) tool. Custom fields and modules are quota-gated by edition.

### Cited Findings
- Marking a field as unique in Leads offers an option to also check converted leads for duplicates. — [Check duplicate records](https://help.zoho.com/portal/en/kb/crm/manage-crm-data/duplication-management/articles/check-duplicate-records)
- The De-duplicate tool works per module. It finds records with identical values in the selected de-dup fields and merges them, but conflicting values must be resolved manually. Only administrators can configure Deduplicate. — [Auto-merge duplicates](https://help.zoho.com/portal/en/kb/crm/manage-crm-data/duplication-management/articles/auto-merge-duplicates); [Profile permissions](https://help.zoho.com/portal/en/kb/crm/security-control/profile-management/articles/manage-profile-permissions)
- Workflow edit/delete triggers do not fire on automatic merges but do fire on manual merges. The API Merge Records call costs 50 credits. — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules); [API limits](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)
- Tags can be used in workflow criteria and added or removed by workflow actions. The API Add/Remove Tags call costs 1 credit per 50 records. — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules); [API limits](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)
- Pending scheduled workflow actions appear on the record's Timeline under "Upcoming Actions". — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- Account-based marketing is listed in Enterprise. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)

### Gaps
- Account hierarchy (parent account), contact roles on deals, and the multi-account contact relationship model were not verified in this session. A Zoho community snippet mentions "Contact Roles" in a Canvas/Client Script demo but gives no data-model details ([Zoho Community](https://community.zoho.com/developer/crm/client-script/)).

## C. Pipelines and deals

### Takeaway
Multiple pipelines (S 5 up to U 50), Kanban views, forecasts (S 5 up to U 20) and Blueprint process enforcement (P 3 up to U 100) are native. Blueprint models states and transitions, each with Before/During/After parts, plus common transitions and per-state SLAs with escalations.

### Cited Findings
- Limits: pipelines F default only / S 5 / P 10 / E 20 / U 50. Forecasts S 5 / P 10 / E 15 / U 20. Kanban views F 1 (Deals/Activities only) / S–E 5 / U 10. — [Comparison](https://www.zoho.com/crm/comparison.html)
- **Kanban:** available on any module. Columns are grouped by a picklist field, and the Kanban settings appear only if the module has picklist fields. Mass operations are supported (mass email, tasks, macros). — [Kanban view help](https://help.zoho.com/portal/en/kb/crm/customize-crm-account/managing-module-views/articles/kanban-views); [Kanban tip](https://www.zoho.com/crm/resources/tips/using-kanban-view.html)
- **Blueprint structure:**
  - Each transition has a Before part (who can run it and when it is available), a During part (fields, checklists and mandatory inputs that block the transition until filled), and an After part (automated actions).
  - A common transition is available from every state, e.g. "Drop Deal" or "Lost".
  - Per-state SLA: escalation actions can fire before or after the SLA is breached.
  - Source: [Design Blueprint](https://help.zoho.com/portal/en/kb/crm/process-management/blueprint/articles/design-a-blueprint); [Blueprint FAQ](https://help.zoho.com/portal/en/kb/crm/faqs/blueprint); [Blueprint overview](https://www.zoho.com/crm/tutorials/blueprint/overview.html)
- The Blueprints API exposes transitions. Failed During-validation blocks the transition. — [Blueprints API v8](https://www.zoho.com/crm/developer/docs/api/v8/blueprints.html)
- Blueprint runs after workflow and approval in the automation execution order (full order in section F). — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- **Zia forecasting:** identifies gaps between forecast targets and actuals and suggests actions. **Field prediction** (P+) can predict win/loss likelihood and expected revenue. — [Zia overview](https://help.zoho.com/portal/en/kb/crm/zia-artificial-intelligence/zia/articles/zia-overview); [AI features](https://www.zoho.com/crm/ai-features-in-zoho-crm.html)
- Competitor mentions in communications (Zia Competitor Alert) can trigger workflows on negative, neutral, overall or positive sentiment. — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- CPQ product configurations: P 10, E 50, U 100. — [Comparison](https://www.zoho.com/crm/comparison.html)

### Inferences
- The "5 common transitions per blueprint / 12 transitions per stage" limits come from the Zoho Creator blueprint doc, not CRM. They should not be assumed for CRM.

### Gaps
- Stage-probability mapping, stage history storage, won/lost reason fields, and forecast target types (revenue vs quantity, territory vs role hierarchy) were not verified.
- The Blueprint handbook PDF is about 9 years old and was not fetched.

## D. Activities

### Takeaway
Tasks, calls and meetings are native in all editions (Free included). Calendar integration (Google/Outlook) is a Standard+ bullet. Workflows can create tasks, meetings and calls, and assignment rules can create follow-up tasks.

### Cited Findings
- Free includes tasks/meetings/calls and follow-up reminders. Standard adds "calendar integration" and Gmail/Outlook integration. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- Workflow actions: tasks can be instant or scheduled, meetings are instant only, and scheduled calls are only available for Leads and Contacts rules. — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- The Activities module has lower custom-field limits than other modules (exact numbers not extracted). — [Comparison](https://www.zoho.com/crm/comparison.html)
- Kanban on Free is limited to the Deals and Activities modules. — [Comparison](https://www.zoho.com/crm/comparison.html)

### Gaps
- Recurring activity rules, Google/Outlook sync direction and conflict handling, the Zoho Bookings integration (booking links), and email scheduling were not verified in this session.

## E. Communication

### Takeaway
Email (IMAP/POP/Zoho Mail, Gmail/Outlook), mass email (S 250/day up to U 2,000/day per org), built-in calling (S+), telephony via PhoneBridge, and a native WhatsApp Business integration are all available. SMS is not native and needs Marketplace extensions. Live chat is Zoho SalesIQ, a separately licensed product.

### Cited Findings
- Mass email limits per org per day: S 250, P 500, E 1,000, U 2,000. Email templates: F 10, S 100, P+ unlimited. — [Comparison](https://www.zoho.com/crm/comparison.html)
- Workflow email alerts have edition- and user-based daily caps. Once the cap is hit, remaining emails are not sent and the Super Administrator is notified. Enterprise can send at Zia's best contact time. — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- Email events (sent, opened, clicked, bounced, not opened, opened-not-replied, not replied, unsubscribed) can drive CommandCenter journey states. This implies open and click tracking exists. — [CommandCenter help](https://help.zoho.com/portal/en/kb/crm/process-management/commandcenter/articles/commandcenter)
- The Send Mail API costs 20 credits. — [API limits](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)
- **WhatsApp (native):**
  - Set up at Setup > Channels > Business Messaging.
  - Requires a Facebook Business Manager account, a verified business, and an unused WhatsApp-enabled number.
  - Bulk messaging and WhatsApp chatbots are not supported in this integration.
  - Also available in the Android app.
  - Source: [WhatsApp business messaging](https://help.zoho.com/portal/en/kb/crm/connect-with-customers/business-messaging/articles/business-messaging-using-whatsapp-for-business-integration-with-zoho-crm); [WhatsApp page](https://www.zoho.com/crm/whatsapp.html); [Android app](https://help.zoho.com/portal/en/kb/crm/crm-mobile/android/collaboration-and-communication/articles/whatsapp-business-messaging-in-zoho-crm-android-app)
- **SMS:** "Zoho does not offer a native solution for SMS messaging". Users are directed to Marketplace SMS integrations (e.g. SMS Magic). — [Zoho One channels guide](https://www.zoho.com/one/guides/channels.html)
- **Telephony:** PhoneBridge is the single integration point for PBX/VoIP providers across Zoho apps. Zoho Voice integrates through PhoneBridge. Built-in calling is a Standard+ bullet. — [PhoneBridge](https://www.zoho.com/phonebridge/telephony-integrations-for-zoho.html); [Zoho Voice pricing](https://www.zoho.com/voice/pricing.html); [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- **Call intelligence (Zia):** call transcription, then sentiment, intent, emotion and a one-line summary. Email summary gives a one-line summary of emails. — [AI features](https://www.zoho.com/crm/ai-features-in-zoho-crm.html)
- **SalesIQ (separate product):** pushes visitors and chats into CRM as leads/contacts with transcripts, and shows CRM data inside SalesIQ. It must be purchased separately (or via the CRM Plus bundle). — [SalesIQ integrations](https://www.zoho.com/salesiq/integration.html); [SalesIQ FAQ](https://www.zoho.com/salesiq/faq-integrations.html); [CRM use case](https://www.zoho.com/crm/resources/usecases/b2b-software-company-automates-salessupport-marketing-workflows-zoho-crm.html); [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- **Workflow messaging:** workflow notification actions support Cliq, Slack and Cisco Webex. — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- **Social:** Zoho Social is included in CRM Plus. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)

### Gaps
- The official per-email recipient limit is unconfirmed. A forum post claims 50 recipients including To/CC/BCC, but that is not authoritative ([forum](https://help.zoho.com/portal/en/community/topic/zoho-crm-mass-email)).
- The list of PhoneBridge-supported providers, call recording mechanics, and the IMAP vs POP sync model were not fetched.

## F. Workflow automation

### Takeaway
Workflow rules are well documented, which makes them a strong model to copy. Each rule has one trigger (record create/edit/delete, date/time, score, recommendation, notes, competitor mention), up to 5 or 10 condition branches with first-match semantics, an instant action set, and up to 5 scheduled actions with time offsets. A fixed global execution order and loop guards apply. Webhooks, Deluge functions, create-record, convert and Zia Agent actions are available.

### Cited Findings
Source for this whole section unless noted: [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules).

**Triggers**
- The trigger type is fixed after the rule is created.
- **Create:** fires on record creation.
- **Create or Edit:** fires on creation or any edit.
- **Edit:** fires on any field change, on specific fields (up to 5 criteria), or on fields in specific sections. Edit and Create-or-Edit have an optional "Repeat this workflow every time a record is edited".
- **Delete:** only email, webhook and function actions are allowed, and deleting from the Recycle Bin does not fire.
- **Date/Time:** relative to Created, Modified, Last Activity or Unsubscribed Time, offset in days, weeks or months, with an execution time and recurrence (once, monthly, yearly). Processing is capped at 5,000 records per 10 minutes, with the rest carried to the next window.
- **Score:** fires when a score increases, decreases or is updated.
- **Recommendation:** needs Zia recommendations.
- **Notes:** fires when a note is added, modified or deleted, with optional note-attribute filters.
- **Competitors:** needs Zia Competitor Alert.
- No activity-based trigger is documented.

**Conditions**
- Up to 10 condition branches on E and U, 5 on S and P.
- Each branch targets matching records, all records, or records not matching earlier branches.
- First match wins: later branches are skipped.
- Criteria are built in a Pattern Editor with and/or and brackets. Without brackets, evaluation is left to right.
- Limits: 25 criteria per rule, 5 lookup fields. Tags are allowed as criteria.

**Actions and limits**
- Instant action set per condition: 5 emails, 5 tasks, 5 field updates, 1 function, 1 webhook, 1 create-record.
- Up to 5 scheduled actions per rule, each with 5 emails, 5 tasks, 5 field updates, 5 functions and 5 webhooks.
- Maximum per rule: 6 functions and 6 webhooks.
- Other action types: tags, meeting, call, custom action (Developer Space), Zia Agent (query with merge fields), create record (P+; Leads, Contacts, Accounts, Deals, Cases or custom modules; owner can be set), convert, and Cliq/Slack/Webex notifications.

**Scheduled-action mechanics**
- Offsets are in minutes, hours or days from the trigger, using the org time zone.
- If the calculated time is already past, the action runs immediately. "A few minutes" of delay is possible.
- If the record stops meeting the criteria, pending actions are deleted. They are rescheduled if the record matches again.
- If the date field used for timing changes, the actions are rescheduled.
- Deleting the record removes its scheduled actions, and restoring it does not bring them back.
- Scheduled actions do not run for a cancelled event or a converted lead.

**Execution order**
- Global sequence: Assignment rules, Review process, Scoring rules, Workflow rules, Approval process, Blueprint, Scoring rules (again), CommandCenter.
- Within a rule: field updates, then tags, then emails, then tasks. Slack, Cliq, webhooks, functions, custom actions and create-record run in parallel. Convert runs last.
- Rules in the same module run in chronological order and can be reordered in List View.

**Loop guards and other behaviour**
- A self-retriggering rule stops after 2 runs. A loop across multiple rules stops after 3 executions.
- Mass Update, Macros and owner changes do trigger rules.
- Admins can lock a rule, which locks its actions too.
- A downgrade or expired subscription disables rules, and they must be re-enabled manually after renewal.

**Monitoring**
- Usage tab shows top email rules by open rate over the last 7 days.
- Workflow configuration changes are recorded in the audit log.
- Summary View lists each rule's criteria and field updates.

**Quotas and related automation features**
- Workflow rule quotas: F 10 (5 active) up to U 150 (100 active) per module; org-wide cap 2,500 (2,000 active). Webhook calls per day: S 25k, P 50k, E 500k, U 1M. — [Comparison](https://www.zoho.com/crm/comparison.html)
- Functions (Deluge) on workflows are capped at 5,000 statements per call. Scheduled functions have a 15-minute limit. — [Functions help](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/actions/articles/associate-functions-workflow-rules); [Function triggers](https://www.zoho.com/crm/developer/docs/functions/triggers-and-associations.html)
- Older docs (circa 2021) give different time-based quotas: 3,000 records per hour, 300 actions per hour, and min(users×50, 2,500) per day, calculated on PST. These conflict with the current 5,000 records per 10 minutes. — [Workflow Rules (developer, older)](https://help.zoho.com/portal/en/kb/zoho-crm-platform/extensions-for-zoho-crm/developer-guide/automation/articles/workflow-rules-21-4-2021)
- **Approval processes:** E has 10 active per module, U has 50, each with up to 5 rules. **Review process:** E 5, U 10 per module. — [Comparison](https://www.zoho.com/crm/comparison.html)
- **CommandCenter (journey orchestration):** builds multi-module journeys that can include third-party apps. Each journey can have 5 versions, with one active at a time. Email events can drive state changes. Active journeys: P 1, E 5, U 5. — [CommandCenter help](https://help.zoho.com/portal/en/kb/crm/process-management/commandcenter/articles/commandcenter); [CommandCenter PDF](https://www.zoho.com/sites/default/files/crm/command-center.pdf?crmprod=1); [Comparison](https://www.zoho.com/crm/comparison.html)
- **Custom schedules (cron-like functions):** E 30 per org, U 50. A Zoho help result says schedules can run at fixed hourly intervals with a minimum gap of 2 hours (not verified on the primary page). — [Comparison](https://www.zoho.com/crm/comparison.html); search snippet from [Troubleshooting automation](https://help.zoho.com/portal/en/kb/crm/troubleshooting/articles/troubleshooting-automation-in-zoho-crm)
- **Configure Workflow Rule API:** workflow rules can be managed via API. — [Configure Workflow Rule API v8](https://www.zoho.com/crm/developer/docs/api/v8/config-workflow.html)

### Inferences
- The documented ordering and loop guards are deterministic, which suggests a single synchronous pipeline per record save, followed by async queues for scheduled actions, webhooks and functions.
- The "5,000 records per 10 minutes" cap suggests a batch scheduler that sweeps date-based triggers in 10-minute windows.

### Gaps
- No dedicated per-execution success/failure log for workflows is documented in the article.
- Webhook retry and failure semantics are not documented in the sources found.
- A community thread claims functions time out on the CRM side after about 5 minutes. This is unofficial ([thread](https://help.zoho.com/portal/en/community/topic/schedule-timeout-5-minutes-vs-stated-15-minutes)).

## G. Marketing

### Takeaway
CRM itself provides web forms, cadences, customer journeys (CommandCenter), Google Ads integration (P+) and account-based marketing (E). Email marketing and marketing automation are Zoho Campaigns and Zoho Marketing Automation, separate products bundled in CRM Plus.

### Cited Findings
- **Standard:** web forms and mass email. **Professional:** customer journeys and Google Ads integration. **Enterprise:** account-based marketing. **CRM Plus Starter:** email marketing (Zoho Campaigns). **CRM Plus Enterprise:** marketing automation, landing pages, webinars, events. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- SalesIQ captures campaign source, name and medium into CRM Leads; medium needs a custom field. — [SalesIQ + Campaigns](https://help.zoho.com/portal/en/kb/salesiq-2-0/integration-guides/zoho-apps/articles/zohocampaigns)

### Gaps
- The Campaigns module in CRM (member status, ROI fields) and multi-touch attribution mechanics were not verified this session.

## H. Support

### Takeaway
CRM has a basic Cases module (web-to-case forms on P+, assignment rules and create-record actions support Cases). Full help desk (SLAs, ticket portal) is Zoho Desk, a separate product bundled in CRM Plus.

### Cited Findings
- Web-to-case forms and customer portals are listed for Professional. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- Cases is a supported module for assignment rules and for the workflow create-record action. — [Assignment rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/assignment-rules/articles/set-assignment-rules); [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- "Customer support and help desk" is part of CRM Plus Starter (Zoho Desk). SalesIQ chats can become Desk tickets; a June 2026 update copies tags and summaries onto them. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html); [SalesIQ what's new](https://www.zoho.com/salesiq/whats-new.html)
- Portals: 1,000 free invites on P, E and U, shared across portal user types. — [Comparison](https://www.zoho.com/crm/comparison.html)

### Gaps
- The Solutions module (knowledge base) and case SLA/escalation inside CRM (rather than Desk) were not verified. Blueprint SLA escalation can be used for this ([Design Blueprint](https://help.zoho.com/portal/en/kb/crm/process-management/blueprint/articles/design-a-blueprint)).

## I. Reports and analytics

### Takeaway
Standard reports are in Free, custom reports are capped at 100 on Standard and unlimited from Professional, and scheduled reports are capped at 100–200. Zia anomaly detection is Enterprise+. Deep BI is Zoho Analytics, a separate product included in CRM Plus. Ultimate adds data preparation.

### Cited Findings
- Custom reports: S 100, P+ unlimited. Scheduled reports: 100 on S, P and E; 200 on U. Detailed report exports per day: 200 on S, P and E; 300 on U. Free: "standard reports" and "export up to 10 times". — [Comparison](https://www.zoho.com/crm/comparison.html); [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- **Zia anomaly detection:**
  - Learns an expected trend from current and past data and flags deviations, e.g. a dip in lead creation.
  - Workflow anomalies include untouched records from the last 7 days and records created in the last 7 days without email follow-ups.
  - Quotas: E 10 trends per org + 1 per user (max 50); U 10 + 2 per user (max 100).
  - Source: [Zia overview](https://help.zoho.com/portal/en/kb/crm/zia-artificial-intelligence/zia/articles/zia-overview); [Trend analysis](https://help.zoho.com/portal/en/kb/crm/zia-artificial-intelligence/notifications/articles/trend-analysis); [Comparison](https://www.zoho.com/crm/comparison.html)
- Reports can be generated from natural language (Zia generative). — [AI features](https://www.zoho.com/crm/ai-features-in-zoho-crm.html)
- Reporting hierarchy is an Enterprise bullet. Analytics is included in CRM Plus Starter. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)

### Gaps
- Report types (tabular, summary, matrix, joined/cross-module) and dashboard component limits were not extracted this session.

## J. Users, roles and permissions

### Takeaway
Access is built from a role hierarchy (record visibility by reporting line) and profiles (CRUD and feature permissions), plus groups, data sharing rules (E+), territories (E+), field-level security and field encryption (E+). The audit log is admin-wide and filtered by subordinates for standard users. Retention claims conflict (60 days vs 3 years).

### Cited Findings
- Roles: F 2, S 5, P 25, E 250, U 500. Profiles: F 2, S 5, P 15, E 25, U 200. Groups: S 20 up to U 250. Territories: E 150, U 250. Data sharing rules: E 25 per module (10 criteria-based), U 100 (15). — [Comparison](https://www.zoho.com/crm/comparison.html)
- The API cost of creating, updating or deleting a data sharing rule is 250 credits, which suggests a heavy recompute of sharing. Territory changes cost 50 credits per territory. — [API limits](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)
- Only administrators can customize Company Details, Fiscal Year, Business Hours, Territory Management, Deduplicate and CRM Variables. Creating or editing a sandbox is admin-only. — [Profile permissions](https://help.zoho.com/portal/en/kb/crm/security-control/profile-management/articles/manage-profile-permissions)
- The security model is described as role-based access, profile permissions and field-level access restrictions. — [Data security](https://www.zoho.com/crm/data-security/)
- Field-level encryption: E 10 fields per module, U 20 (Enterprise bullet). — [Comparison](https://www.zoho.com/crm/comparison.html); [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- **Audit log:**
  - Admins see all users' logs. Standard users see their own and their subordinates'.
  - Retention conflict: one help article says "up to 60 days", while the more recent FAQ says actions from the last 3 years and recommends exporting periodically.
  - Source: [Audit log FAQ](https://help.zoho.com/portal/en/kb/crm/faqs/audit-log/articles/audit-logs-3-2-2023)
- "Multi-team management across territories" is an Enterprise bullet. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)

### Gaps
- IP restrictions, session management, login history and multi-org mechanics were not verified per edition (the comparison page checkmarks were lost in extraction).
- How territory hierarchy combines with role hierarchy for visibility was not researched.

## K. Customization and extensibility

### Takeaway
The platform layer is extensive:
- Custom modules and fields, layouts and layout rules, validation rules.
- Canvas (designer for list, detail, form and print views), Client Script (browser-side JavaScript), custom buttons, Deluge functions, widgets, Kiosk Studio, wizards.
- Developer sandboxes and the REST API v8 with OAuth.
- API capacity is metered by credits per rolling 24 hours plus concurrency caps, not per-minute rate limits.

### Cited Findings
- **API credits per rolling 24 hours:**
  - Formula: base 50,000 + users × (S 250 / P 500 / E 1,000 / U 2,000) + add-ons.
  - Maximum per 24h: S 100k, P 3M, E 5M, U unlimited. Free is fixed at 5,000.
  - The window is a "rolling 24-hour window, from the start of the call".
  - The `X-API-CREDITS-REMAINING` header appears once usage reaches 50% of the limit.
  - Source: [API limits v8](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)
- **Credit costs:**
  - Most calls: 1 credit.
  - Insert/update/upsert: 1 per 10 records. Tags: 1 per 50 records. Mass delete by ids: 1 per 100 records.
  - COQL: 1 (up to 200 rows), 2 (201–1,000), 3 (1,001–2,000). Get records with cvid: 3.
  - Convert lead 5; Send mail 20.
  - Merge, mass change owner, Bulk Read init, record count, global picklist changes and mass delete by CVID: 50 each.
  - Mass convert 200; Bulk Write init 500; create custom module 500; transfer records and delete user 500.
  - Custom field create/update/delete: 10 per field.
  - Source: [API limits v8](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)
- **Concurrency (simultaneous calls per org per app):** F 5, S 10, P 15, E 20, U 25. A sub-concurrency cap of 10 applies to heavy calls (cvid/sort_by, convert, upsert of more than 10 records, send mail, search from function, Query/COQL, Composite API). Exceeding it returns `TOO_MANY_REQUESTS`. There is no per-minute rate limit. — [API limits v8](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)
- The API references index lists the full v8 surface: Records, COQL/Query, Bulk Read/Write, Composite, Notifications, metadata and so on. — [API references v8](https://www.zoho.com/crm/developer/docs/api/v8/api-references.html)
- Edition quotas for custom modules, custom fields, layouts, validation and layout rules, custom buttons, function credits, widgets, kiosks, wizards and Canvas views: see the limits table above. — [Comparison](https://www.zoho.com/crm/comparison.html)
- Client Scripts are JavaScript snippets that run in the browser. They support custom buttons and List View on Canvas pages, and work with Blueprints. — [Zoho Community, Client Script](https://community.zoho.com/developer/crm/client-script/); [Kaizen #129](https://help.zoho.com/portal/en/community/topic/kaizen-129-client-script-support-for-blueprints)
- Generative customization: modules, workflows and reports can be created from natural language, and an image can be turned into a Canvas template. — [AI features](https://www.zoho.com/crm/ai-features-in-zoho-crm.html)
- "Build apps with Vibe" (Enterprise) and custom AI/ML via QuickML (Ultimate). — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)

### Gaps
- OAuth scope model and token lifetimes, Notifications API (watch) channel expiry, the SDK language list, Bulk API record limits per job, and marketplace extension review and pricing were not fetched in this session.

## L. AI (Zia)

### Takeaway
Zia is native and quota-gated by edition:
- **Predictive:** Zia scores, field prediction and Vision from P; churn and anomaly from E.
- **Enrichment:** S+.
- **Generative (Smart Prompt, prompt builder, summaries):** runs on Zoho's own Zia LLM or third-party LLMs (OpenAI and others) through Zoho's keys or the customer's own key (BYOK).
- **Zia Agents:** usage-priced on LLM tokens.
- Edition gating for generative AI is inconsistent across sources (P+ vs E+).

### Cited Findings
- **Features:**
  - Zia scores, field prediction (win/loss, revenue) and churn prediction.
  - Anomaly detection and best time to contact, which uses call-answer and email-reply timing and shows only after the contact opens, clicks or sends an email.
  - Email sentiment (positive/negative/neutral, with alerts on consecutive negative emails), intent (query/request/complaint, with custom trainable intents) and emotion.
  - Competitor alerts, data enrichment, and a recommendation builder.
  - Zia Vision: image validation, duplicate image or face detection, and ICR text extraction.
  - Generative: smart prompt (draft or refine emails, enhance notes), prompt builder (custom AI buttons on record and list pages), record summaries, email and call summaries, call transcription, module/workflow/report generation from natural language.
  - Source: [AI features in Zoho CRM](https://www.zoho.com/crm/ai-features-in-zoho-crm.html); [Best time to contact](https://help.zoho.com/portal/en/kb/crm/zia-artificial-intelligence/communication/best-time-to-contact-customers/articles/using-best-time-to-contact); [Zia overview](https://help.zoho.com/portal/en/kb/crm/zia-artificial-intelligence/zia/articles/zia-overview)
- **LLM providers:** a recent CRM help article says OpenAI can be enabled through Zoho Key Service, which turns on default models. Search snippets also list Google, Anthropic and Cohere as providers available in all data centres except CN. — [Zia models / Smart Prompt](https://help.zoho.com/portal/en/kb/crm/zia-artificial-intelligence/generative-ai/articles/zia-models)
- **Edition requirements conflict:**
  - An older community post says OpenAI integration requires Enterprise or above.
  - A later post says OpenAI Smart Prompt is available for Enterprise and above in the US, EU, IN, AU and CA data centres.
  - The newer help article lists Professional, Enterprise and Ultimate.
  - Zia's in-house LLM for Smart Prompt was English-only and US data centre only, according to a page that is about 1.5 years old and likely outdated.
  - Source: [Intro OpenAI for CRM](https://help.zoho.com/portal/en/community/topic/introducing-zias-integration-with-openai-for-zoho-crm); [Smart Prompt powered by Zia](https://help.zoho.com/portal/en/community/topic/smart-prompt-is-now-powered-by-zia); [Zia models](https://help.zoho.com/portal/en/kb/crm/zia-artificial-intelligence/generative-ai/articles/zia-models)
- **BYOK:** customers who have their own OpenAI key can use the integration. — [Zia OpenAI overview](https://help.zoho.com/portal/en/kb/zia/generative-ai/articles/an-overview-of-zia-s-integration-with-openai)
- **Zia Agents pricing:** building agents is free and you pay for LLM usage. Zoho-hosted models include a monthly token allowance; external OpenAI models through Zoho's keys have no free allowance. Workflows can invoke a deployed Zia Agent as an action. — [Zia Agents pricing](https://www.zoho.com/agents/pricing.html); [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- **AI quotas per edition:** see the Zia quotas table above. — [Comparison](https://www.zoho.com/crm/comparison.html)

### Gaps
- The exact token allowances and prices for Zia LLM in CRM were not extracted.
- The specific default OpenAI model names in the snippet could not be verified on the primary page and are omitted here.

## M. Other modules, ecosystem and compliance

### Takeaway
"Inventory management" (Products, Price Books, Quotes, Sales Orders, Invoices, Purchase Orders, Vendors) and CPQ are Professional+ bullets. Accounting, subscription billing, full inventory and e-signature are separate Zoho products (Books, Billing, Inventory, Sign), with a QuickBooks integration on P+. Sandboxes are E+. Data backups (2 per month, 4 on Ultimate) and HIPAA compliance (Standard+) are documented.

### Cited Findings
- "Inventory management", CPQ and QuickBooks integration are listed in Professional; data enrichment and HIPAA compliance in Standard. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- Data backups per month: S, P and E 2; U 4. Extra backups are paid. Admins request backups. — [Comparison](https://www.zoho.com/crm/comparison.html); [Data backup](https://help.zoho.com/portal/en/kb/crm/data-administration/data-backup/articles/requesting-data-backup)
- Sandboxes: E has 3 configuration-only + 2 configuration-and-data; U has 7 + 3. — [Comparison](https://www.zoho.com/crm/comparison.html)
- Data is replicated across servers in real time, which is separate from customer-requested backups. — [Data security](https://www.zoho.com/crm/data-security/)
- Multi-currency: S 5 active currencies, P 10, E 25, U 50. Mobile apps are included in Free. — [Comparison](https://www.zoho.com/crm/comparison.html); [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- Migration assistance is an Ultimate bullet. — [Pricing](https://www.zoho.com/crm/zohocrm-pricing.html)

### Gaps
- Zoho Sign, Books, Billing and Inventory integration depth, GDPR tooling, encryption-at-rest details, mobile offline mode, the multi-language list and the data migration tool were not verified in this session.

## UI/UX patterns

### Takeaway
The documented UI patterns are:
- Kanban by picklist on any module.
- Canvas, a no-code visual designer for list, detail, form and print views (50 list and 25 other views per module).
- Wizards (multi-step forms; "sequential data collection").
- Kiosks (guided screen flows).
- A record Timeline with "Upcoming Actions".

### Cited Findings
- Kanban, Canvas, wizards and kiosks per the limits above. — [Comparison](https://www.zoho.com/crm/comparison.html); [Kanban help](https://help.zoho.com/portal/en/kb/crm/customize-crm-account/managing-module-views/articles/kanban-views)
- The Timeline shows upcoming scheduled workflow actions. — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)

### Gaps
- Navigation layout (left nav vs top tabs) in the current UI was not verified from an official source this session.

## Inferences for a competing multi-tenant CRM (cross-cutting)

### Takeaway
Zoho's architecture patterns that are worth copying are:
- A per-edition quota table for every configurable object.
- A rolling-24-hour credit-based API meter with weighted costs per operation and concurrency caps.
- A fixed, documented automation execution order with loop guards.
- Workflow scheduled actions that are re-evaluated and rescheduled as the record changes.
- Assignment rules restricted to non-manual creation channels, with a default-user fallback.

### Cited Findings
- See sections F, A and K. — [Configuring workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules); [Assignment rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/assignment-rules/articles/set-assignment-rules); [API limits v8](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)

### Inferences
- Weighted API costs (mass convert 200, bulk write 500, sharing rule 250) signal which operations are expensive server-side: sharing recomputation, bulk jobs and schema changes. A competitor should meter similarly.
- Zoho distinguishes "native in CRM" from "separate Zoho product" for live chat, help desk, marketing automation, BI, e-sign and accounting. A competing CRM can differentiate by bundling a subset natively, for example native SMS, which Zoho lacks, and WhatsApp bulk messaging and bots, which Zoho's native integration excludes.

### Gaps
- Areas not researched in depth because of the time budget: activities and calendar sync, telephony provider list, Campaigns module and ROI, Cases/Solutions, report types, IP/session security, SDKs and Notifications API, the Zoho Books/Inventory/Sign/Billing integrations, mobile offline, and GDPR tooling.
