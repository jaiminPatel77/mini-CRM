# Decoding six CRMs to build a better one

The six CRMs studied here converge on the same core (leads, contacts/accounts, pipelines, activities, rule-based automation, role-and-record permissions) and diverge sharply on everything around it: Zoho and Salesforce sell a deep metadata platform metered by per-edition quotas, HubSpot sells a free CRM plus per-seat hubs and a credit meter for AI, Odoo sells an open-source ERP-integrated CRM whose algorithms can be read line by line, LeadSquared sells India-first lead distribution, field sales and provider-agnostic WhatsApp/SMS/telephony, and Freshsales sells a cheap, contact-centric suite with bundled Freddy AI. For a new multi-tenant CRM on Angular + ASP.NET Core + PostgreSQL, the evidence points to a clear strategy: copy the well-documented mechanics (Zoho's fixed automation execution order and loop guards, Salesforce's stage-to-probability-to-forecast-category mapping and share-table model, Odoo's quota-based round-robin and transparent naive-Bayes scoring, LeadSquared's SLA-driven reassignment and BSP-agnostic WhatsApp connector), and differentiate where incumbents are weak or expensive: native WhatsApp with bulk and bots, India DLT-compliant SMS, availability-aware lead routing in the base plan, a workflow engine with a real execution log and retries, and AI priced transparently. The architecture should stay a modular monolith on a shared PostgreSQL schema with `tenant_id` on every row, enforced twice: by EF Core named query filters and by PostgreSQL `FORCE ROW LEVEL SECURITY`. That second layer is not optional in this codebase, because the current tenant filter in `MiniCrmDbContext.cs` fails open and returns every tenant's rows whenever no tenant context is set. The rest of this report documents how each competitor works, compares them feature by feature, and turns the findings into a module blueprint, a PostgreSQL schema, a workflow-engine design, an integration plan and a seven-phase roadmap.

---

## Part 1. Executive summary and how to read this report

### Six products, three business models, one shared core

The competitive set splits into three camps. **Platform CRMs** (Salesforce Sales Cloud, Zoho CRM) expose nearly every object, rule and UI surface as metadata and ration it through per-edition numeric quotas: Zoho caps workflow rules per module at 10 on Free up to 150 on Ultimate, with a 2,500 org-wide ceiling ([Zoho comparison](https://www.zoho.com/crm/comparison.html)), and Salesforce enforces per-transaction governor limits such as 100 synchronous SOQL queries and 150 DML statements ([Apex governor limits](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_gov_limits.htm)). **Suite CRMs** (HubSpot, Odoo, Freshsales) win on bundling: HubSpot's free CRM covers 2 users and 1,000 contacts ([HubSpot pricing](https://www.hubspot.com/pricing/crm)), Odoo's One App Free tier gives one app with unlimited users ([Odoo pricing](https://www.odoo.com/pricing)), and Freshsales starts at $9/user/month ([Freshsales pricing](https://www.freshworks.com/crm/pricing/)). **Vertical/regional CRMs** (LeadSquared) win on India-specific depth: phone-as-unique-key, 18 WhatsApp providers, about 31 DLT-compliant SMS connectors, field-force geofencing and a paid Distribution Engine ([LeadSquared WhatsApp connector](https://help.leadsquared.com/whatsapp-business-messaging-connector/); [SMS connectors India](https://help.leadsquared.com/leadsquared-sms-connectors-india/)).

### Ten findings that shape the blueprint

| # | Finding | Why it matters for your build | Evidence |
|---|---|---|---|
| 1 | Every vendor gates capability by **numeric quotas per plan**, not only feature flags (Zoho's limits table, HubSpot's technical limits, LeadSquared's access limits). | Model plans as an `edition_limits` table from day one; enforce in services, not UI. | [VOD] [Zoho](https://www.zoho.com/crm/comparison.html), [HubSpot](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits), [LeadSquared](https://help.leadsquared.com/access-limits-of-features/) |
| 2 | Automation engines that publish an **execution order and loop guards** (Zoho, Salesforce) are the easiest to reason about; Odoo logs and skips failures with no retry. | Publish your own order of execution; build retries, DLQ and a run log as product features. | [VOD] [Zoho workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules); [VSC] [base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py) |
| 3 | Round-robin assignment ranges from **simple rotation** (Zoho, Freshsales) to **quota + availability + SLA reassignment** (LeadSquared Distribution Engine, paid). Salesforce has no native toggle. | Ship availability- and capacity-aware round-robin natively; it is a paid add-on elsewhere. | [VOD] [LeadSquared DE](https://help.leadsquared.com/distribution-engine/); [DNR] [Salesforce assignment rules](https://help.salesforce.com/s/articleView?id=sf.customize_leadrules.htm&type=5) |
| 4 | WhatsApp is **add-on or plan-gated everywhere**: Odoo Enterprise-only, HubSpot Marketing/Service Pro+ with 1,000 template messages/month, Zoho without bulk or bots, Salesforce via Service Cloud Messaging. | Native WhatsApp with templates, bulk, inbox and bots is a credible differentiator, especially in India. | [VOD] [Odoo WhatsApp](https://www.odoo.com/documentation/19.0/applications/productivity/whatsapp.html), [HubSpot WhatsApp](https://knowledge.hubspot.com/inbox/connect-whatsapp-to-the-conversations-inbox), [Zoho WhatsApp](https://help.zoho.com/portal/en/kb/crm/connect-with-customers/business-messaging/articles/business-messaging-using-whatsapp-for-business-integration-with-zoho-crm) |
| 5 | Meta changed WhatsApp economics repeatedly: per-message pricing since 1 Jul 2025, service/utility charges resumed 1 Oct 2026 with 1,000 free service messages per number, India WABAs must bill in INR by 31 Dec 2026, Cloud-API marketing sends sunset 13 Oct 2027. | Build a category-aware send router and a per-tenant cost meter now. | [VOD] [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing); [Meta blog](https://developers.facebook.com/blog/post/2026/10/21/sunsetting-marketing-messages-on-the-cloud-api/) |
| 6 | Lead scoring is either **rule-based points** (HubSpot, LeadSquared, Zoho rules) or **ML** (Odoo naive Bayes in open source; Salesforce Einstein; Zoho Zia). Odoo's model is fully readable and needs no ML infrastructure. | Ship rule-based scoring in MVP and a per-tenant naive-Bayes probability in v2. | [VSC] [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py) |
| 7 | Salesforce's published architecture (shared schema, `MT_Data` flex columns, typed pivot index tables, OrgID partitioning, share tables to groups) is the reference for multi-tenant metadata at extreme scale. | Use the same ideas at SMB scale with `jsonb` + field definitions + expression indexes, and a share table keyed to groups. | [VOD] [Salesforce architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture) |
| 8 | AI is now **metered**: HubSpot Credits at $0.01, Salesforce Flex Credits at $500/100K (20 credits/action), Zoho Zia Agents on LLM tokens, LeadSquared Lumen at 1/4/10 credits, Freddy AI Agent at $49/100 sessions. | Design an AI usage ledger and per-tenant caps before shipping AI. | [VOD] [HubSpot catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog); [Agentforce pricing](https://www.salesforce.com/agentforce/pricing/) |
| 9 | Your codebase's tenant filter `!HasTenant || x.CompanyId == CurrentTenantCompanyId` **fails open**: with no tenant context it returns all tenants' rows. | Fix before adding background jobs, workflows or more webhooks; add RLS as a second wall. | Code-verified: `backend/src/MiniCRM.Infrastructure/Data/MiniCrmDbContext.cs` lines 43–58 |
| 10 | Library licensing moved: MassTransit v9 and MediatR went commercial; Hangfire Open is LGPL with paid Pro features. | Prefer an in-house Postgres outbox + Quartz/Hangfire Open, or Wolverine (MIT). | [VOD] [MassTransit v9](https://masstransit.massient.com/introduction/v9-announcement); [Hangfire pricing](https://www.hangfire.io/pricing/) |

### Evidence labels used throughout

Research for this report was carried out in **December 2026** (notes dated 2026-12-07). The underlying notes used several verification conventions; they are normalised here into five labels.

| Label | Meaning | Maps from notes |
|---|---|---|
| **[VOD] Verified-from-official-docs** | Stated on an official vendor page (help centre, developer docs, pricing, legal catalog) fetched or search-confirmed in Dec 2026. | `[V]`, `[DOC]`, `[VERIFIED]`, "Verified" |
| **[VSC] Verified-from-source-code (Odoo)** | Read directly from Odoo Community source on GitHub (branch 18.0, some 19.0). | `[SRC]` |
| **[DNR] Documented-but-not-re-fetched** | Comes from an official doc URL known before the session but not re-read in Dec 2026 (Salesforce help often blocked automated fetches with HTTP 403 or JavaScript rendering). Long-standing mechanics are reliable; numbers should be spot-checked. | `[D]`, `[OFFICIAL-DOC, not re-fetched]` |
| **[INF] Inferred reference architecture** | Reasoned from verified facts or from known patterns; not sourced. | `[I]`, `[INF]`, `[INFERENCE]`, "Inferences" |
| **[REC] Recommendation** | The author's design decision for your build. | `[RECOMMENDATION]` |

Third-party figures (G2, Capterra, aggregators, BSP blogs) are marked **[3P]** where they appear, and "**not verified**" means the notes found no source at all.

### Source conflicts and gaps you should know about

| Topic | Conflict or gap | How this report treats it |
|---|---|---|
| Zoho USD prices | Official page renders USD with JavaScript; $14/$23/$40/$52 (annual) come from G2/Capterra/aggregators [3P]. INR ₹800/₹1,400/₹2,400/₹2,600 mapped by column position. | Quote USD as [3P], INR as [VOD] with mapping caveat. |
| Zoho audit-log retention | One article says 60 days; newer FAQ says 3 years ([Audit log FAQ](https://help.zoho.com/portal/en/kb/crm/faqs/audit-log/articles/audit-logs-3-2-2023)). | Both reported. |
| Zoho time-based workflow quotas | Current: 5,000 records/10 min; older (2021) doc: 3,000 records/hour. | Current figure used. |
| Zoho generative AI edition | Professional+ (newer help) vs Enterprise+ (older community posts). | Reported as conflicting. |
| Odoo pricing | Pricing page geolocated to CAD; USD $31.10/$38.90 Standard from a search snippet; Toolradar claim that Custom rose to US$76.20 on 2026-10-31 is unconfirmed. One App Free text is internally inconsistent on multi-company. | CAD quoted as [VOD]; USD with caveat. |
| HubSpot API limits | Dev docs: 625,000/day on Pro and 250/10s with add-on; legal catalog: 650,000/day and different burst figures; integrations note could not confirm "110 req/10s for public apps". | Both reported. |
| LeadSquared pricing | Official INR page shows only Sales Pro ₹2,500 and Sales Super ₹5,000; third parties cite Lite/Pro/Super at $25/$50/$100 [3P]. | INR used; USD flagged as legacy/unverified. |
| Freshsales limits | Account hierarchy 25 levels/250 children vs older 5/50; bulk email per user vs per account; API 1k/2k/5k per hour vs flat 1k; sequences on Growth 0 vs 5; Freshdesk sync every 15 min vs 12 h. | All reported side by side. |
| Salesforce numbers | Most help pages are [DNR]; Enterprise API "100,000 + 1,000/license" is [VOD], an older "15,000 + 1,000" figure is outdated. "500 flex columns" comes from the 2008 whitepaper and is unverified. | Labelled per claim. |
| WhatsApp India INR rates | Marketing ₹0.8631 and utility/auth ~₹0.115 from several BSP blogs; AiSensy quotes ₹1.09/₹0.145 (likely with markup). Official rate card is a CSV not read. | Reported as [3P] with conflict. |
| Angular facts | angular.dev says "a major release every 12 months", contradicting the historical six-month cadence; zoneless-by-default timing differs between sources. | Version-agnostic recommendations. |
| Your ADR 001 | Two rationale points (RLS needs superuser; `SET LOCAL` leaks across pools) are contradicted by PostgreSQL docs. | Discussed in Part 7. |

### How to read the rest

Parts 2–4 are descriptive (what competitors do and how). Parts 5–13 are prescriptive (what you should build). Readers who only need the build plan can start at Part 5 and return to Parts 3–4 when a design decision needs justification. The stack assumed throughout is the one already in the repository: Angular 22 standalone components with Signals, ASP.NET Core 10 (Minimal APIs, SignalR), EF Core 10 with Npgsql, and PostgreSQL 18.

---

## Part 2. Individual CRM analysis

Each subsection follows the same order: positioning and pricing, then modules A–M in a table (how the feature works, plan availability, and whether it is native, a paid add-on or an integration), then UI patterns, strengths and weaknesses. "Not verified" means the notes did not establish the fact.

### 2.1 Zoho CRM

**Positioning.** Zoho CRM is a quota-driven platform CRM with five editions: Free (3 users), Standard, Professional, Enterprise and Ultimate. Capability is gated mostly through numeric limits per edition, and adjacent capabilities (help desk, live chat, marketing automation, BI) are separate Zoho products bundled in CRM Plus ([Zoho pricing](https://www.zoho.com/crm/zohocrm-pricing.html)).

**Pricing and editions**

| Edition | USD/user/month (annual / monthly) [3P] | INR/user/month annual [VOD] | Headline additions |
|---|---|---|---|
| Free | $0 (3 users) | ₹0 | Contacts, reminders, workflows, 10 templates, standard reports, 5,000 API calls/day, mobile |
| Standard | $14 / $20 | ₹800 | Mass email, built-in calling, multiple pipelines, web forms, forecasting, enrichment, custom modules |
| Professional | $23 / $35 | ₹1,400 | Blueprint, inventory, CPQ, predictive AI, unlimited reports, portals, Google Ads, QuickBooks |
| Enterprise | $40 / $50 | ₹2,400 | Territories, reporting hierarchy, custom buttons/functions, approvals, sandbox, field encryption, extended AI |
| Ultimate | $52 / $65 | ₹2,600 | Enhanced limits, QuickML custom AI, data preparation, migration assistance |

Sources: [Zoho pricing](https://www.zoho.com/crm/zohocrm-pricing.html), [comparison](https://www.zoho.com/crm/comparison.html), [G2](https://www.g2.com/products/zoho-crm/pricing) [3P]. The narrow INR gap between Enterprise and Ultimate versus the USD gap suggests either regional pricing or a column-mapping error [INF].

**Modules A–M**

| Module | How it works | Plan availability | Delivery |
|---|---|---|---|
| A. Lead management | Assignment rules in six steps: module/criteria (up to 25 criteria per entry), assign to users/roles/groups in round-robin or by condition or Zia-suggested owner (needs 6 months of data), optional availability check on online status (can lag 5 min) and/or shift, optional follow-up task, default user. **Rules fire only on import, web form and API, not manual creation.** Unavailable targets fall back to the default user. Lead conversion uses a type-restricted field-mapping table; duplicate check order on conversion is unique Contact fields → unique Account fields → Contact email → Account name → Contact name. Convert Lead API costs 5 credits ([assignment rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/assignment-rules/articles/set-assignment-rules); [convert leads](https://help.zoho.com/portal/en/kb/crm/sales-force-automation/leads/articles/convert-leads)). | Web forms F 1 → U 100 per module; email parser E+; scoring rules S+ (1 rule/10 criteria up to 5/50); Zia scores P+ (5/org); enrichment S+ (500 records/user). | Native [VOD] |
| B. Contacts & accounts | Unique-field duplicate checks plus an admin-only per-module De-duplicate tool that merges identical values; conflicts resolved manually. Workflow edit triggers do not fire on automatic merges. Tags usable in criteria. Account hierarchy and contact roles **not verified**. | Custom modules S 10 → U 500; custom fields per module S 10 → U 500. | Native [VOD] |
| C. Pipeline | Pipelines F default → U 50; Kanban on any module grouped by a picklist; forecasts S 5 → U 20. **Blueprint** models states and transitions with Before (who/when), During (mandatory fields/checklists that block the transition) and After (actions) parts, common transitions available from every state, and per-state SLAs with escalation ([Design Blueprint](https://help.zoho.com/portal/en/kb/crm/process-management/blueprint/articles/design-a-blueprint)). Stage-probability mapping and stage history storage **not verified**. | Blueprint P 3 → U 100. | Native [VOD] |
| D. Activities | Tasks, calls, meetings and reminders in all editions; calendar integration S+. Workflows create tasks (instant or scheduled), meetings (instant) and scheduled calls (Leads/Contacts only). Recurrence and sync direction **not verified**. | Free+ | Native [VOD] |
| E. Communication | Email via IMAP/POP/Zoho Mail or Gmail/Outlook; mass email S 250/day → U 2,000/day per org. **WhatsApp is native** (Setup > Channels > Business Messaging; needs Meta Business Manager, verified business, unused number) **but excludes bulk messaging and chatbots**. **SMS is not native**: "Zoho does not offer a native solution for SMS messaging" — Marketplace apps such as SMS Magic ([Zoho One channels](https://www.zoho.com/one/guides/channels.html)). Telephony through PhoneBridge; built-in calling S+. Live chat is SalesIQ (separate). Zia call transcription and sentiment. | Mass email S+; WhatsApp edition **not verified**. | Native (email, WhatsApp), 🔌 SMS, separate product (chat, social) |
| F. Workflow automation | One trigger per rule (create, edit, create-or-edit, delete, date/time, score, notes, recommendation, competitor). Up to 5 (S/P) or 10 (E/U) condition branches, **first match wins**. Instant actions per branch: 5 emails, 5 tasks, 5 field updates, 1 function, 1 webhook, 1 create-record; up to 5 scheduled actions. Fixed global order and loop guards (self-loop stops after 2 runs, cross-rule loop after 3). Detail in Part 4. | Rules F 10 → U 150 per module; webhooks S 25k/day → U 1M/day. | Native [VOD] |
| G. Marketing | Web forms, cadences (S+), CommandCenter journeys (P 1 → U 5 active), Google Ads (P+), ABM (E). Email marketing is Zoho Campaigns; marketing automation is Zoho Marketing Automation, both in CRM Plus. | P+/E+ | Native (light), separate product (full) |
| H. Support | Basic Cases module, web-to-case (P+), customer portal (P+, 1,000 free invites). Full help desk is Zoho Desk. | P+ | Native (light), separate product |
| I. Reports | Standard reports on Free; custom reports S 100, P+ unlimited; scheduled reports 100–200; Zia anomaly detection E+; natural-language report generation. Deep BI is Zoho Analytics. Report types **not verified**. | Free+ | Native |
| J. Users/permissions | Role hierarchy (record visibility by reporting line) + profiles (CRUD/feature permissions) + groups + data sharing rules (E+) + territories (E+) + field-level security + field encryption (E 10, U 20 fields/module). Roles F 2 → U 500. API cost of a sharing-rule change is 250 credits, signalling heavy recomputation. | Free (minimal) → E+ (sharing, territories) | Native [VOD] |
| K. Customization | Custom modules/fields, layouts, validation rules, Canvas view designer, Client Script (browser JS), custom buttons, Deluge functions (5,000 statements/call), widgets, kiosks, wizards, sandboxes (E+). API v8 uses **credits per rolling 24h**: 50,000 + users × (250/500/1,000/2,000) by edition, weighted costs (convert 5, send mail 20, merge 50, bulk write 500), concurrency F 5 → U 25 ([API limits](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)). | Graduated by edition | Native [VOD] |
| L. AI (Zia) | Predictive: Zia scores, field prediction (win/loss, revenue), churn, anomaly, best time to contact, sentiment/intent/emotion, competitor alerts, Vision. Generative: smart prompt, prompt builder, summaries, NL-generated modules/workflows/reports. LLMs: Zia's own model or OpenAI and others via Zoho keys or BYOK. **Zia Agents**: building is free; pay for LLM tokens ([Zia Agents pricing](https://www.zoho.com/agents/pricing.html)). Generative edition gating conflicts (P+ vs E+). | Predictive P+/E+; enrichment S+ | Native, usage-priced agents |
| M. Additional | Inventory (products, price books, quotes, SO, invoices, PO) and CPQ P+; QuickBooks P+; backups 2/month (U 4); HIPAA S+; multi-currency S 5 → U 50; accounting/billing/e-sign are separate Zoho products. | P+ | Native / separate products |

**UI patterns.** Kanban by picklist on any module; Canvas no-code designer for list, detail, form and print views; wizards for multi-step data entry; kiosks for guided screen flows; a record Timeline that shows **"Upcoming Actions"** from scheduled workflows ([Kanban views](https://help.zoho.com/portal/en/kb/crm/customize-crm-account/managing-module-views/articles/kanban-views)).

**Strengths.** The most thoroughly documented automation semantics in the set (order, loop guards, scheduled-action rescheduling); breadth of platform features at low per-seat prices; weighted API credit metering that reveals which operations are expensive; native WhatsApp; generous Free tier for 3 users.

**Weaknesses.** No native SMS; WhatsApp without bulk or bots; round-robin is a plain rotation with default-user fallback rather than skip-to-next; assignment rules skip manually created records; no documented per-execution workflow log or webhook retry semantics; key adjacent capabilities (Desk, SalesIQ, Campaigns, Analytics) require separate products or CRM Plus; quotas everywhere create upgrade friction.

### 2.2 Odoo CRM

**Positioning.** Odoo CRM is one app in an open-source (LGPL-3) ERP suite. Leads and opportunities are a single model, `crm.lead`, distinguished by `type`. Its distinguishing value for this research is that core algorithms (assignment, predictive scoring, deduplication, automation) are readable in the Community source ([crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py); [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)).

**Pricing and editions** ([Odoo pricing](https://www.odoo.com/pricing), page rendered in CAD)

| Plan | Price per user/month | Includes | Hosting |
|---|---|---|---|
| One App Free | CAD 0 | One app, unlimited users; adding a second app moves you to Standard | Odoo Online |
| Standard | CAD 35.20 / 44.00 (discount for 12 months on initial users); USD $31.10 annual / $38.90 monthly per search snippet | All apps | Odoo Online |
| Custom | CAD 57.90 / 73.00; USD $46.70/$58.40 [3P]; claimed rise to $76.20 unconfirmed | All apps + Studio, multi-company, **External API**, "Agentic AI" | Online, Odoo.sh or on-premise |

Not included in any plan: implementation, IAP credits (SMS, lead generation, AI scanning) and custom-code maintenance. **The external API (XML-RPC/JSON-RPC/JSON-2) is available only on Custom** ([Odoo 19 external API](https://www.odoo.com/documentation/19.0/developer/reference/external_api.html)).

**Modules A–M**

| Module | How it works | Plan availability | Delivery |
|---|---|---|---|
| A. Lead management | Lead stage optional (`crm.group_use_lead`). Inbound email via mail gateway `message_new` (subject → name, sender → email, no auto-assignment to the gateway user). Rule-based assignment runs manually or on a repeating cron: weighted-random allocation to teams, then quota-driven round-robin to members, leads processed by descending probability (algorithm in Part 4). Lead Mining via IAP: 1 credit per company lead plus 1 per contact. Lead enrichment module `crm_iap_enrich` still in 19.0. Odoo 19 adds business-card scanning and a live-chat AI agent that generates leads ([lead mining](https://www.odoo.com/documentation/19.0/applications/sales/crm/acquire_leads/lead_mining.html); [Odoo 19 notes](https://odoo.com/odoo-19-release-notes)). | Community (assignment, scoring); IAP credits extra | Native [VSC]/[VOD]; 💲 IAP |
| B. Contacts & accounts | No separate Account object: both are `res.partner` with `is_company` and `parent_id`; `commercial_partner_id` used for dedup and billing roll-up. Custom fields via Studio (Custom plan) or Python modules. | All plans | Native [VSC] |
| C. Pipeline | `crm.stage` (optionally per team, won-stage flag). `prorated_revenue = expected_revenue × probability / 100`; optional recurring revenue (`recurring_revenue / number_of_months`); `date_closed` auto-set; `stage_id` and `probability` tracked in chatter. Lost = archived (`active=False`) + `lost_reason_id`. Forecast view and quotations come from Sales app [INF]. | All plans | Native [VSC] |
| D. Activities | `mail.activity` (generic, any model) typed by `mail.activity.type` with chaining (suggest/trigger next); activity **plans** bundle sequences. Google/Outlook calendar sync and Appointments edition split **not verified**. | All plans | Native [VSC] |
| E. Communication | Email via aliases and mail gateway. **WhatsApp is Enterprise-only**, on Meta's WhatsApp Business Platform (App ID, Phone Number ID, WABA ID, permanent system-user token, app secret; Odoo generates a public callback URL and verify token); templates are Marketing/Utility/Authentication with buttons and `{{n}}` variables; a reply within 15 days of a template opens a Discuss chat ([Odoo WhatsApp](https://www.odoo.com/documentation/19.0/applications/productivity/whatsapp.html)). **Odoo Phone** (VoIP renamed in v19): WebRTC + SIP over WebSocket; verified providers Axivox, DIDWW, OnSIP ([Odoo Phone](https://www.odoo.com/documentation/19.0/applications/productivity/phone.html)). SMS via IAP credits [INF]. Facebook Lead Ads native connector **believed absent, not verified**. | WhatsApp: Enterprise; others vary | Native (email), Enterprise (WhatsApp), 💲 IAP (SMS) |
| F. Workflow automation | `base.automation` with 18 trigger types including stage set, user set, tag set, on save, on delete, UI onchange, time-based (date field ± delay, optional working calendar), message received/sent, and **incoming webhook** (`/web/hook/<uuid>`). Time rules run from one cron whose interval is a tenth of the smallest delay, clamped 1–240 minutes. **Per-record failures are logged and skipped; no retry queue** ([base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py)). | Community | Native [VSC] |
| G. Marketing | Separate apps: Email/SMS Marketing, Events, Surveys (Community [INF]); Marketing Automation and Social Marketing (Enterprise, weak evidence). UTM fields on leads; "Source" is a scoring variable. Odoo 19 adds AI prompts in email templates. | Mixed | Separate apps |
| H. Support | Helpdesk app (believed Enterprise-only) with SLA policies by team, priority, tags, customer, service; deadlines in working hours with excluded stages; Odoo 19 tag-based ticket assignment ([Helpdesk SLA](https://www.odoo.com/documentation/19.0/applications/services/helpdesk/overview/sla.html)). | Enterprise [INF] | Separate app |
| I. Reports | Generic pivot, graph, cohort and list views on any model plus `crm.activity.report`; Odoo 19 lets users build dashboards from a blank canvas. Spreadsheet dashboards Enterprise [INF]. | All plans | Native |
| J. Users/permissions | ACLs (`ir.model.access`) + domain record rules (`ir.rule`). Sales tiers: "Own Documents Only" (rule `user_id = me OR user_id = False`, so **unassigned leads are visible**), "All Documents", Administrator. Global multi-company rule. Audit = field tracking in chatter, not a full audit log. Multi-company requires Custom on Online ([crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml)). | All plans; multi-company Custom | Native [VSC] |
| K. Customization | Studio (Custom plan) for fields, models, views, automations and approvals; Python modules (not on Odoo Online). **JSON-2 API** in Odoo 19: `POST /json/2/<model>/<method>`, bearer API key, one SQL transaction per call; XML-RPC/JSON-RPC removal scheduled for Odoo 22 (fall 2028) / Online 21.1 (winter 2027). | API: Custom only | Native [VOD] |
| L. AI | Predictive lead scoring (naive Bayes, Community, "always active"). Odoo 19 AI: agents with RAG over documents/Knowledge/websites/PDFs that act in the database, AI fields, AI in server actions, natural-language search to domain, "Draft with Odoo AI", chatter summaries, live-chat AI agent, ChatGPT 5.0 and bring-your-own Gemini. "Agentic AI" listed on Custom. AI pricing/credits **not verified**. | Scoring: all; agentic AI: Custom | Native |
| M. Additional | Integrated Sales (quotations), Accounting, Subscriptions, Sign, Documents, POS, Events; WhatsApp ties into quotations and POS receipts. Hosting options Online / Odoo.sh / on-prem. Backups, regions and GDPR terms **not verified**. | Per plan | Native suite |

**UI patterns.** Every app reuses one view framework: Kanban, list, form-with-chatter, activity matrix, pivot, graph, calendar, cohort, map. Top bar has app switcher, search with facets/filters/group-by and, in v19, an "Ask AI" button; Kanban quick-create can link a contact to a company ([Odoo 19 notes](https://odoo.com/odoo-19-release-notes)).

**Strengths.** Transparent, inspectable algorithms; lead and opportunity in one table keeps conversion cheap; integrated ERP depth (quote → invoice → subscription); unlimited users on One App Free; mature generic view framework; JSON-2 API with modern bearer keys.

**Weaknesses.** WhatsApp, Studio, multi-company and the external API sit behind Enterprise/Custom; automation has no retry, DLQ or run-history UI and polls on a cron with up to 240-minute granularity; assignment has no availability or skills routing, and a member with capacity below 15 leads/30 days gets a daily quota of 0 (HALF-UP rounding of capacity/30) [INF from [VSC] formula]; no full audit log natively; "own documents" visibility leaks unassigned leads to every salesperson.

### 2.3 HubSpot CRM

**Positioning.** HubSpot is a free CRM plus per-seat hubs (Marketing, Sales, Service, Content, Data, and since June 2026 **Revenue Hub**, the rebrand of Commerce Hub covering quotes, contracts, billing and payments). Seat types are Core, Sales, Service, Revenue, View-Only and Partner; AI is metered through HubSpot Credits ([Revenue Hub news](https://www.hubspot.com/company-news/introducing-revenue-hub-quote-to-cash-finally-in-one-place); [catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog)).

**Pricing** ([catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog); [pricing CRM](https://www.hubspot.com/pricing/crm); [Sales](https://www.hubspot.com/pricing/sales/enterprise?products=sales-hub-professional_1&term=annual); [Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual))

| Item | Starter | Professional | Enterprise |
|---|---|---|---|
| Core seat (list) | $20 (promo $7 annual / $10 monthly) | $50 | $75 |
| Sales or Service seat | n/a | $100 ($90 annual commit) | $150 |
| Revenue seat | n/a | $95 (promo $57) | $140 (promo $98) |
| Onboarding fee (Sales/Service) | none | $1,500 | $3,500 |
| Marketing Hub | 1,000 marketing contacts | from $800/mo, 3 Core seats, 2,000 contacts, $3,000 onboarding | from $3,600/mo, 5 seats, 10,000 contacts, $7,000 onboarding |
| Included credits/month | 500 | 3,000 (Data Hub 5,000) | 5,000 (Data Hub 10,000) |

Free: $0, up to 2 users, 1,000 contacts plus 1,000 records of other standard objects. Credits cost $0.01 (PAYG, 10-credit increments) or $10 per 1,000/month packs; they reset monthly, only paid and Partner seats consume them, and an account spend cap defaults to 50% above monthly credits ([KB credits](https://knowledge.hubspot.com/account-management/understand-hubspot-credits-and-billing)). Customer Agent costs 50 credits per resolution and Prospecting Agent 100 credits per recommended lead ([HubSpot news](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete), search summary).

**Modules A–M**

| Module | How it works | Plan availability | Delivery |
|---|---|---|---|
| A. Lead management | **Contact** (person, free) is separate from the **Lead** object (Sales Hub Pro+), which has its own pipeline with terminal Qualified/Disqualified stages and is associated to a contact or company. Assignment via the workflow action **"Rotate record to owner"**: load balanced, round robin or random across users or teams; only active Sales/Service seat holders are eligible; if none, no owner is assigned; one object rotated at a time "to ensure fairness". **Lead scoring tool**: fit, engagement or combined scores from property and event rules with points, caps, High/Medium/Low labels and an A1–C3 matrix; engagement decay every 1/3/6/12 months; AI-generated scores need Marketing Enterprise and ≥50 contacts (25 converted) ([lead scoring](https://knowledge.hubspot.com/scoring/understand-the-lead-scoring-tool)). Dedupe on email (contacts) and primary domain (companies; not for API-created companies); up to 10 custom unique properties (not enforced on forms). | Leads, rotation: Sales Pro+; scoring: Marketing or Sales Pro+ | Native [VOD] |
| B. Contacts & accounts | Many-to-many associations with labels (up to 50 per object pair, paired labels like Parent/Child, optional cardinality); per-record caps 10,000 (free) / 250,000 (paid). Custom objects Enterprise-only (Smart CRM Ent: 10 definitions, 1M records). 1,000 custom properties per object on Pro/Ent. Segments active/static Free 50/1,000 → Pro 2,000/2,000. Deleted records restorable for 90 days ([restore](https://knowledge.hubspot.com/records/restore-deleted-records)). | Labels Pro+; custom objects Ent | Native [VOD] |
| C. Pipeline | Custom pipelines Free 0 / Starter 15 / Pro 100 / Ent 350 per account (shared across objects; Flexible Seats accounts get 350 on Pro). Each stage has a probability for weighted amounts; per-stage conditional and **required** properties block saving; Pipeline Rules tab controls edit access and approvals. Forecast tool (Sales/Service Pro+): categories Not forecasted / Pipeline / Best case / Commit / Closed won, mapped from stages, rep override, monthly or quarterly ([pipelines](https://knowledge.hubspot.com/object-settings/set-up-and-customize-pipelines); [forecast](https://knowledge.hubspot.com/forecast/set-up-the-forecast-tool)). Deal journey analytics Enterprise. | Starter+ (multiple); Pro+ (forecast) | Native [VOD] |
| D. Activities | Engagements (tasks, calls, meetings, notes, emails) associate to up to 1,000 records. Scheduling pages: one-on-one (any plan), group and round robin (Sales/Service Starter+), with "Prioritize contact owner", buffers, minimum notice, CAPTCHA, Gmail/Office 365 calendar sync ([scheduling pages](https://knowledge.hubspot.com/meetings-tool/create-and-edit-scheduling-pages)). Recurring tasks and queues **not verified**. | Free+ | Native |
| E. Communication | Conversations inbox / help desk unifies email, chat, bots, WhatsApp, Messenger and calling. **WhatsApp** needs Marketing or Service Pro+, uses Meta "coexistence" (same number in Business App and HubSpot), up to 25 numbers per WABA, no history sync, 24-hour session window, **template messages capped at 1,000/month**, verified business needed for >50 business-initiated conversations/day. Calling: 500 / 3,000 / 12,000 minutes (Starter/Pro/Ent), 1/3/5 numbers, transcription 750/1,500 hours. Sequences 5,000 per account; daily sends per user Pro 500, Ent 1,000. SMS segmenting rules documented in the catalog ([WhatsApp KB](https://knowledge.hubspot.com/inbox/connect-whatsapp-to-the-conversations-inbox); [Service pricing](https://www.hubspot.com/pricing/service/enterprise?term=annual)). | WhatsApp Pro+; calling Starter+ | Native (with Meta fees) |
| F. Workflow automation | Object-based workflows; Sales Starter 50 (restricted), Pro 300, Ent 1,000. **Send a webhook** action and **custom code** actions require Data Hub Pro+; both retry for up to 3 days starting 1 minute after failure with intervals capped at 8 hours; 4xx not retried except 429 (honours Retry-After); optional action-level rate limiting. Custom code: Node 24, 20-second runtime, 128 MB ([webhooks in workflows](https://knowledge.hubspot.com/workflows/how-do-i-use-webhooks-with-hubspot-workflows); [custom code](https://developers.hubspot.com/docs/api/workflows/custom-code-actions)). Trigger/re-enrollment/branch types **not verified** this session. | Starter+; webhooks/code Data Hub Pro+ | Native [VOD]; 💲 Data Hub |
| G. Marketing | Marketing Hub priced on marketing contacts; email sends Free 2,000/month, paid 5×/10×/20× contact tier; ads (Pro/Ent 500 connected accounts), campaigns Pro 5,000 / Ent 10,000; multi-touch attribution and journey analytics Enterprise. Fall 2026 betas: Campaign, Content and Nurture agents. | Marketing Hub | Paid hub |
| H. Support | Service Hub: tickets, help desk workspace, knowledge bases (Pro 1 KB/2,000 articles; Ent 25/10,000), surveys, health scores, playbooks, Customer Agent (50 credits/resolution). SLA and portal tiers **not verified**. | Service Hub | Paid hub |
| I. Reports | Dashboards Free 10 / Starter 30 / Pro 75 / Ent 100 (50 reports each); custom reports Pro 100 (10M events/query), Ent 500 (100M). Data studio datasets (credit-metered 25/75/200 credits per use); Snowflake/BigQuery/S3 on Data Hub Ent. | Free+ | Native |
| J. Users/permissions | Per-object **View/Edit/Delete/Merge** each scoped to All / Team / Own / None, plus an "Unassigned" checkbox; Create and bulk delete separate; "Communicate" separate from View; asset partitioning by team. Sensitive Data (app-layer encryption, field-level access, audit) Enterprise-only. Hosting US, Canada, Australia, EU ([permissions guide](https://knowledge.hubspot.com/user-management/hubspot-user-permissions-guide)). | All (scopes); Ent (sensitive data) | Native [VOD] |
| K. Customization | Private apps 100 req/10 s (Free/Starter) or 190 (Pro/Ent) with daily caps 250k / 625k (catalog says 650k) / 1M; public OAuth apps 110 req/10 s per install. App webhooks retry 10 times over 24 hours, 5-second timeout, batches under 100 events, may be duplicated or out of order ([usage guidelines](https://developers.hubspot.com/docs/developer-tooling/platform/usage-guidelines); [webhooks guide](https://developers.hubspot.com/docs/api-reference/latest/webhooks/guide)). Fall 2026: MCP Server, Agent CLI. | By tier | Native |
| L. AI (Breeze) | Breeze Assistant; agents (Customer, Prospecting, Data, Content, Campaign, Nurture, Deal Progression, Revenue, Knowledge Base, Closing); Agent Builder/Agent Hub; AI lead scores (Marketing Ent); AI dataset columns. Metered by credits with outcome-based pricing ([Spotlight](https://www.hubspot.com/spotlight)). | Starter+ (credits) | Native, metered |
| M. Additional | Revenue Hub: interactive quotes that buyers sign and pay, contracts, billing, HubSpot Payments or Stripe; 100 quotes and 10,000 line items per deal; multi-currency, e-signatures and payments on Starter per FAQ. | Revenue Hub | Paid hub |

**UI patterns.** Board view with weighted amounts; sales workspace with preset lead views (Open leads, Target Accounts, Recent Activity, Not in Sequence); redesigned CRM records (private beta) and personalised navigation (public beta) in Fall 2026; cross-object filtering on index pages ([Spotlight](https://www.hubspot.com/spotlight)). The familiar three-column record layout is **not verified** in the notes.

**Strengths.** Best free tier for adoption; clean separation of Contact versus Lead object; association labels with cardinality; precise, documented webhook and retry semantics; transparent permission matrix (View/Edit/Delete/Merge × scope); 90-day restore; outcome-based AI pricing.

**Weaknesses.** Steep price cliffs (onboarding fees $1,500–$7,000; Marketing Pro from $800/month); key automation (webhooks, custom code) behind Data Hub; custom objects Enterprise-only; WhatsApp template volume capped at 1,000/month and requires Pro+; rotation only to paid Sales/Service seats; native Lead Sync does not store the Meta Lead ID needed for Conversions API ([Meta: find the Lead ID](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration/how-to-find-the-lead-id)).

### 2.4 LeadSquared

**Positioning.** LeadSquared is an India-first, high-velocity sales and lead-management CRM for BFSI, education, healthcare and real estate. The lead is the core record (there is no separate Contact entity in the classic model), and most advanced capabilities are sold as add-ons enabled by support or the account manager. The legacy "Marvin" UI reached end of life on 31 Aug 2026; everything now runs on **NextGen** ([Marvin EOL](https://help.leadsquared.com/news/marvin-end-of-life/)).

**Pricing** ([Sales CRM pricing](https://www.leadsquared.com/sales-crm-pricing/); [Marketing pricing](https://www.leadsquared.com/marketing-automation-pricing/))

| Plan | Price (billed annually) | Key limits |
|---|---|---|
| Sales Pro | ₹2,500/user/month | 50,000 email inclusions; 2 GB + 20 MB/user storage; 7 permission templates; 2 BYOR reports/user; 3 webhooks; 500 Converse+Chatbot; "Basic" automation types |
| Sales Super | ₹5,000/user/month | 100,000 emails; 10 GB + 20 MB/user; unlimited templates; 5 BYOR/user; 30 webhooks; 2,000 Converse+Chatbot; "Basic + Advanced" automation |
| Marketing Pro | ₹90,000 per account (2 users) | 100,000 emails/month; 25 BYOR |
| Marketing Super | ₹149,000 per account (2 users) | 250,000 emails/month; 50 BYOR |

USD figures of $25/$50/$100 (Lite/Pro/Super) appear only on third-party sites [3P] and contradict the current INR page, which has no Lite. Add-ons with unpublished prices: Distribution Engine, Opportunities, Accounts, Object Types, Service CRM, SIERA analytics, Converse, Chatbot, WhatsApp, portals, Notespark, Invorto. API limits: Pro 10,000/day + 1,000/user/day (max 250,000) at 10 calls/5 s; Super 100,000/day + 1,000/user/day (max 1M) at 20 calls/5 s ([rate limits](https://apidocs.leadsquared.com/rate-limits/)).

**Modules A–M**

| Module | How it works | Plan availability | Delivery |
|---|---|---|---|
| A. Lead management | A lead needs at least one unique field; **Email, Phone and Mobile are unique by default**, maximum 3 unique fields; "Phone Control" normalises country code and digit counts. Capture: forms, landing pages, API (sync and async), CSV (25,000 rows default, 300,000 max), portals, email parser, and Indian portal connectors (99acres, Shiksha, IndiaMART every 3 h, JustDial, MagicBricks, Google Ads lead forms, Facebook/Instagram Lead Ads). UTM parameters map automatically to Lead Source/Medium/Campaign/Content. Manual merge up to 20 leads (irreversible); automation "Merge Lead" after an "If Lead Exists" check. Two distribution tiers: the **Distribute Lead** automation card (round-robin with quotas and check-in filter) and the paid **Distribution Engine** (Part 4). Three scores: lifetime Lead Score (activity points, e.g. Email Open +2, Unsubscribe −20), time-windowed Engagement Score (≤366 days, recomputed about hourly) and 0–10 Lead Quality Score ([lead scoring](https://help.leadsquared.com/how-does-lead-scoring-work/); [merge](https://help.leadsquared.com/how-to-merge-leads-in-your-leadsquared-account/)). | Native; connectors and DE paid | Native / 💲 / 🔌 |
| B. Contacts & accounts | Accounts (paid, B2B) with types, stages and owners; access follows lead ownership. **Object Types** (NextGen, custom entities like Student/Parent/Dealer, 5 by default) cannot coexist with Accounts. Custom Field Sets add grouped, repeatable fields including files. Lists static/dynamic/refreshable; Smart Views (≤10 tabs) as saved queues. 75 custom lead fields (raisable). | Accounts, Object Types paid | Native / 💲 |
| C. Pipeline | Opportunities (paid): one **Opportunity Type** per product pipeline, fixed statuses Open/Won/Lost with configurable stages under each; mandatory comments on status change; dedupe rules per type; distribution, quotas and approvals. **No Kanban or forecasting documentation found** (unverified either way). | Paid add-on | 💲 |
| D. Activities | Custom activity types with score, direction, location tracking and change logging; tasks are Appointments (recurring allowed) or To-dos. Calendar sync is a paid connector (Appointments only). Strong field sales: check-in/out with Online/Away/Offline, location tracking, **geofenced activities and tasks** (radius in metres), Journeys (beat plans with manager approval), device binding, offline task completion ([geofencing](https://help.leadsquared.com/leadsquareds-geofencing/)). | Native; Journeys add-on | Native / 💲 |
| E. Communication | Email campaigns native (bot-filtered opens/clicks). **WhatsApp** via "WhatsApp Business" marketplace connector with **18 providers** (Meta Cloud API, Gupshup, Kaleyra, Infobip, WATI, Interakt, AiSensy, Airtel, Tata Tele…), auto-lead creation from unknown numbers, templates mapped to mail-merge fields, bulk sends, automation actions, delivery/read tracking; groups unsupported; messaging limits changed only by LeadSquared support. **SMS** via about 31 Indian providers with **DLT-approved sender IDs and templates**. Telephony via Exotel, Ozonetel, Knowlarity, Ameyo, 3CX, RingCentral and the **Universal Telephony Connector** (click-to-call, agent popup, call routing to owner, disposition); SIM-based call tracking on Android. **Converse** inbox for WhatsApp, US SMS and in-app chat ([telephony](https://help.leadsquared.com/leadsquared-telephony-feature-overview/); [Converse](https://help.leadsquared.com/leadsquared-converse/)). | Connectors, Converse paid | 🔌 + provider (3P) |
| F. Workflow automation | Visual canvas: trigger → conditions (If/Else, Multi If/Else first-match, Wait, Wait Until Activity, Split Test, If Exists) → actions. **50 cards per automation; auto-termination after 50 triggers per lead per day; 400-day total wait per path.** Webhook and Lapp cards: 30-second timeout, 0–3 retries 5 minutes apart. **Failure Report** with retry of one card or all; email alert to up to 20 users on first failure per day; workflow history kept 10 days. Approvals connector: up to 6 levels with Approve/Reject/Forward/Return. Lapps = hosted serverless JavaScript ([automation actions](https://help.leadsquared.com/automation-actions-custom/); [failure report](https://help.leadsquared.com/automation-failure-report/)). | Native; approvals paid | Native / 💲 |
| G. Marketing | Email campaigns, landing pages (Landing Pages Pro paid), forms, UTM capture, visitor tracking (100-day history, 2-year cookie), GenAI email writer (not on NextGen). Multi-touch attribution **not found**. | Marketing plans | Native |
| H. Support | **Service CRM** (paid, separate login): omnichannel tickets, assignment rules by availability/shift/capacity, SLA policies per priority (first, next, resolution response) on business hours with reminders and escalations, CSAT, Lexi AI (AI Agents, Ticket AI Summary, Auto QA) each paid ([SLA config](https://help.leadsquared.com/service-crm/service-level-agreement-sla-configuration/)). | Paid product | 💲 |
| I. Reports | Standard reports with scheduling; **SIERA** (paid) self-service builder with joins/unions, expressions, pivots, drill-down (20 columns, 3 row groupings); dashboards 25 dashlets; ACE goals, incentives and leaderboards (paid). | Native / paid | Native / 💲 |
| J. Users/permissions | Fixed roles (Sales User sees own leads; Sales Manager all; Marketing User; Administrator; Super Administrator) refined by **Permission Templates** (CRUD, import, export, field-level view/edit); Sales Groups for hierarchy visibility; Teams for workday/holiday/views; time-bound Lead Share (default revoke 90 days). IP whitelisting, 2FA, SSO (Google, ADFS, Azure AD, Okta), field encryption with BYOK via AWS KMS, audit logs; Lead Field Audit paid on Enterprise/Super. ISO 27001:2022, SOC 2 Type 2; 7 hosting regions incl. Mumbai and Hyderabad ([security summary](https://help.leadsquared.com/summary-of-leadsquared-security-features/); [API host](https://apidocs.leadsquared.com/api-host/)). | Templates on select plans | Native |
| K. Customization | REST v2 with **per-user accessKey/secretKey** headers (no OAuth found); bulk endpoints (25–50 records); **Async API** with up to 10 retries (30 s → 3 h); Lapps, Batch Jobs, Universal Data Sync (paid no-code integration builder), custom tabs/actions, Mavis DB, Sandbox v2 ([Async API](https://apidocs.leadsquared.com/async-api/)). | By plan | Native |
| L. AI | **Lumen Copilot** (77 CRM actions, knowledge Q&A, NL analytics; 1/4/10 credits per request, only completed requests charged); **Notespark** call analysis in 20+ languages incl. Hindi/Kannada/Telugu; **Invorto** voice bots; AI chatbots; GenAI email; Lexi AI for service. Predictive ML scoring **not documented** ([Lumen](https://help.leadsquared.com/leadsquared-lumen/); [Notespark](https://help.leadsquared.com/notespark-feature-overview/)). | All paid/credit-metered | 💲 |
| M. Additional | Portals for loan/admission journeys, Document Designer (India/USA), Document Manager (LOS), drawn signature fields, KYC via IDfy, payment fields for 8 gateways (Razorpay, PayU, Paytm, Stripe…), Razorpay payment links; single default currency only (no multi-currency conversion found). | Mostly paid | 💲 / 🔌 |

**UI patterns.** Grid-plus-tabs rather than boards: **Manage Leads** grid (20 columns, bulk actions), **Smart Views** as "my queue" tabs with counts and auto-refresh, Lead Details with activity history, call recordings, audit trail and up to 10 custom tabs, NextGen shell with global search, Quick View drawer and App Tabs; inbound-call Agent Popup ([Smart Views](https://help.leadsquared.com/smart-views-feature-guide/); [NextGen](https://help.leadsquared.com/leadsquared-nextgen-new-web-experience/)).

**Strengths.** Best-in-class lead distribution (availability, quotas, queues, SLA reassignment, load balancing); India-native channels (DLT SMS, Indian telephony, 18 WhatsApp BSPs, IndiaMART/99acres connectors); field-force features; strong automation guardrails and a failure report with retry; vertical lending stack.

**Weaknesses.** Pricing opacity (most valuable modules are "contact your account manager"); Opportunities, Accounts and Distribution Engine are paid; no Kanban/forecasting evidence; per-user API keys instead of OAuth; single currency; GenAI email not available on NextGen; rationed custom reports (BYOR quotas).

### 2.5 Salesforce Sales Cloud

**Positioning.** Salesforce is the metadata-platform reference. On **3 Sep 2026** it replaced its edition line-up with **Core / Advanced / Max** (benchmarked against legacy Enterprise, Unlimited and Agentforce 1), each bundling Agentforce, Slack, Tableau Next, Premier Success and Flex Credits; legacy customers keep their pricing ([Salesforce editions news](https://www.salesforce.com/news/stories/salesforce-simplifies-editions-2026/)). Most help and limits documents still use the legacy names.

**Pricing** ([Sales pricing](https://www.salesforce.com/sales/pricing/); [Agentforce pricing](https://www.salesforce.com/agentforce/pricing/))

| Edition | USD/user/month | Highlights |
|---|---|---|
| Free Suite | $0 | Basic CRM |
| Starter Suite | $25 (monthly or annual) | Leads, accounts, contacts, opportunities; built-in sales flows and lead routing; AI email/event/contact sync; email marketing |
| Pro Suite | $100 (annual) | More customization/automation, **quoting and forecasting**, AgentExchange |
| Core | $195 | Professional features + Premier Success, Slack Business+, Tableau Next, built-in AI, **500K Flex Credits/org** |
| Advanced | $395 | + enhanced security, Backup & Recover, Archive, Data Detect, Security Center, **1M Flex Credits** |
| Max | $550 | + Agentforce for Sales, Coworker, Spiff, Sales Planning, Maps, **2.75M Flex Credits/year** |

Add-ons: Agentforce for Sales $150/user, Revenue Intelligence $220, Revenue Cloud $200, PRM $10/login. Agentforce metering: Flex Credits $500 per 100,000 (an action is 20 credits ≈ $0.10, voice 30), or $2 per conversation, or per-user add-ons; Salesforce Foundations ($0) includes Agentforce Builder and Prompt Builder.

**Modules A–M**

| Module | How it works | Plan availability | Delivery |
|---|---|---|---|
| A. Lead management | Web-to-Lead HTML form posting to `webto.salesforce.com` with **500 leads/24 h** (excess queued). **One active assignment rule per object**, ordered entries, first match wins, else Default Lead Owner; fires on UI create (checkbox), Web-to-Lead, import or API header. Queues own records. **No native round-robin toggle**: patterns are Omni-Channel (Least Active / Most Available with capacity), Flow, a `MOD()` formula, or AppExchange apps; Starter markets "built-in lead routing" [VOD]. **No native email-to-lead.** Matching rules (Exact or fuzzy: Jaro-Winkler, Metaphone 3, Name Variant, Initials, Acronym, Kullback-Leibler, Edit distance) + duplicate rules (Allow with alert, or Block), 5 active each per object. Merge ≤3 records. Conversion to Account + Contact + optional Opportunity with admin-mapped custom fields; converted lead becomes read-only. Einstein Lead Scoring 1–99 with top factors (org model needs roughly ≥1,000 leads and ≥120 conversions in 6 months) ([assignment rules](https://help.salesforce.com/s/articleView?id=sf.customize_leadrules.htm&type=5); [matching methods](https://help.salesforce.com/s/articleView?id=sf.matching_rules_matching_methods.htm&type=5)). | All editions; Einstein AI tiers | Native [DNR] |
| B. Contacts & accounts | Account hierarchy via `ParentId` (does **not** drive sharing); Contacts to Multiple Accounts via `AccountContactRelation`; Person Accounts (irreversible) for B2C; Account Teams create share rows; Contact Roles on opportunities, contracts, cases; Topics as tags; implicit sharing (child access gives Read on parent account) ([sharing architecture](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)). | All | Native |
| C. Pipeline | Stage picklist where each value carries IsClosed, IsWon, DefaultProbability and ForecastCategory (Pipeline/Best Case/Commit/Closed/Omitted); Sales Processes expose stage subsets per record type; `OpportunityHistory` auto-records stage, amount, probability, close date; Collaborative Forecasts by measure and hierarchy with adjustments and quotas, materialised in `ForecastingItem`; Pipeline Inspection; Opportunity Teams and Splits (revenue splits total 100%); Products, Price Books, schedules; Path with key fields and guidance. No standard loss-reason field. | Forecasting Pro Suite+ | Native [DNR] |
| D. Activities | Task and Event with polymorphic `WhoId`/`WhatId`; shared activities up to 50 contacts; recurrence and reminders; archived after 365 days. **Einstein Activity Capture** syncs Gmail/Exchange but stores captured email outside standard records, so it is **not reportable** in standard reports. Sales Engagement cadences and work queue (add-on; 2026 packaging unknown). | All; EAC/Engagement vary | Native / 💲 |
| E. Communication | Lightning email, List Email; mass email per org per day Enterprise 1,000 / Unlimited 5,000. **WhatsApp, SMS and web chat are Service Cloud Messaging channels (add-ons)**; each enhanced WhatsApp channel links to one WABA that **must be created inside Salesforce's embedded signup**. Telephony: **Open CTI** (free API for any vendor), Service Cloud Voice (Amazon Connect or partner), Sales Dialer (add-on). Einstein Conversation Insights. Social Studio retired ([Trailhead WhatsApp](https://trailhead.salesforce.com/content/learn/modules/whatsapp-for-service-cloud/get-started-with-whatsapp)). | Messaging add-on | 💲 / 🔌 |
| F. Workflow automation | **Flow** is the single declarative engine (record-triggered before-save and after-save with scheduled paths, schedule-triggered, platform-event-triggered, autolaunched, screen, orchestration, approvals). Workflow Rules and Process Builder end of support 31 Dec 2025. Deterministic **Order of Execution** under per-transaction governor limits; fault paths; Paused and Failed Flow Interviews page; Outbound Messages retry for 24 h; Platform Events and CDC (72-hour retention, replay ID) ([order of execution](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_triggers_order_of_execution.htm)). | All (scope varies) | Native [DNR] |
| G. Marketing | Campaign + CampaignMember with member statuses, 5-level hierarchy, Customizable Campaign Influence (first/last/even/custom), Campaign ROI report. Real marketing automation is a separate product (Account Engagement/Pardot, Marketing Cloud). | Campaigns all; MA separate | Native / separate |
| H. Support | Service Cloud: Cases, Email-to-Case, Entitlements and Milestones (business-hour SLAs), Lightning Knowledge, Omni-Channel, Experience Cloud portals, Surveys. | Service Cloud | Separate cloud |
| I. Reports | Report types (primary + up to 3 related objects), tabular/summary/matrix/joined (5 blocks), **2,000-row on-screen cap**, cross filters, dashboards with dynamic running user, reporting snapshots, historical trend reporting (3 months + current); Tableau Next bundled from Core. | All | Native [DNR] |
| J. Users/permissions | Profiles, permission sets and groups (CRUD + FLS); **OWD → role hierarchy → sharing rules (owner 300, criteria 50 per object) → teams → territories → manual → Apex managed shares**, union then filtered by restriction rules; implicit sharing; Shield (encryption, event monitoring, Field Audit Trail 60 fields/10 years); Setup Audit Trail 180 days; MFA required for UI logins ([sharing architecture](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)). | All; Shield add-on | Native [VOD]/[DNR] |
| K. Customization | Everything is metadata: custom objects/fields (formula, roll-up summary 25–40/object), Lightning App Builder, Dynamic Forms, validation rules, Apex, LWC, sandboxes, DevOps Center. APIs: REST, SOAP, Bulk 2.0, Composite, GraphQL, Pub/Sub, Streaming, Metadata, Tooling. **Daily API limit Enterprise 100,000 + 1,000 per license, rolling 24 h** ([API limits](https://developer.salesforce.com/docs/platform/salesforce-app-limits-cheatsheet/guide/salesforce-app-limits-platform-api.html)). | Edition-scaled | Native |
| L. AI | Einstein predictive (lead/opportunity scoring, activity insights, Conversation Insights) plus **Agentforce** agents (SDR/Lead Nurture, Prospecting, Sales Coach); **Einstein Trust Layer** (grounding respecting sharing and FLS, PII masking, zero data retention, toxicity detection, audit). Bundled Core+, metered by Flex Credits. | Core+ / add-ons | Native, metered |
| M. Additional | Quotes with PDF templates, Orders, Contracts, Files (2 GB), multi-currency + Advanced Currency Management (dated rates on opportunities only), Translation Workbench, mobile with Briefcase offline, Recycle Bin 15 days; Revenue Cloud for CPQ/billing; e-signature via AppExchange; Hyperforce and EU Operating Zone. | Mixed | Native / 💲 |

**UI patterns.** Lightning record pages assembled in App Builder with Dynamic Forms; Path across the top of records; Activity Timeline with "Upcoming & Overdue" and "Past Activities"; Kanban list views with column totals; Split view; utility bar softphone via Open CTI.

**Strengths.** The deepest, best-documented data-access model and order of execution; canonical opportunity model (stage → probability → forecast category); collaborative forecasting; matching rules with fuzzy algorithms; huge ecosystem; explicit multi-tenant governors.

**Weaknesses.** Price ($195+ for mid-market capability); no native round-robin, email-to-lead or loss reason; WhatsApp/SMS only via Service Cloud Messaging add-ons; EAC emails not reportable; complexity and admin overhead; merge limited to 3 records.

### 2.6 Freshsales (Freshworks CRM / Freshsales Suite)

**Positioning.** Freshsales is a low-cost, contact-centric CRM. In the current product, prospects live in Contacts and lifecycle stages plus statuses replace a separate Leads module (the public API has no Lead resource) ([community thread](https://community.freshworks.com/freshsales-11250/leads-on-december-2022-27311); [API docs](https://developers.freshworks.com/crm/api/)). Chat and WhatsApp run on Freshchat infrastructure, telephony on Freshcaller, tickets on Freshdesk.

**Pricing** ([Freshsales pricing](https://www.freshworks.com/crm/pricing/); [Suite pricing](https://www.freshworks.com/crm/suite/pricing/))

| Plan | USD/user/month (annual) | Adds |
|---|---|---|
| Growth | $9 | Kanban, lifecycle stages, chat/email/phone, templates, custom fields, basic workflows |
| Pro | $39 | Contact scoring, deal insights, custom sales activities, territories, sales sequences, AI sales emails |
| Enterprise | $59 | Forecasting insights, field-level permissions, custom modules, sandbox, audit logs |

All plans include 500 marketing contacts in the Suite; add-ons: Branded documents $19/user, Freddy AI Agent $49 per 100 sessions (500 free sessions once), marketing contacts from $100 per 5,000/month, CRO from $219. A Freddy Copilot price ($29/agent) applies to Freshdesk/Freshchat, not Freshsales. The Free plan is no longer on the pricing page.

**Modules A–M**

| Module | How it works | Plan availability | Delivery |
|---|---|---|---|
| A. Lead management | Leads arrive via web forms, chat/bot, email-to-contact conversion, import and API. **Auto-assignment rules**: AND/OR conditions, round-robin among selected users, highest-priority matching rule wins, condition-less rule acts as catch-all, optional territory scope ([auto-assign](https://crmsupport.freshworks.com/support/solutions/articles/50000002703-how-to-auto-assign-records-to-users-sales-owners-)). Load-balanced assignment exists only for Freshdesk/Freshchat (IntelliAssign). Freddy contact scoring (Pro+) from historical data. Freddy dedup on last name, name, company and email; merges are permanent; deals move only if same account. | Growth+; rules 50 on Pro; scoring Pro+ | Native [VOD] |
| B. Contacts & accounts | `sales_accounts` with many-to-many links (up to 25 accounts per contact); hierarchy 25 levels and 250 children (older KB: 5/50); Account 360 tabs; custom fields 150 per object on Growth; custom modules Enterprise (20 modules, 630 fields) ([custom field limits](https://crmsupport.freshworks.com/support/solutions/articles/50000002390-what-are-custom-field-limits-)). | Growth+; modules Ent | Native |
| C. Pipeline | Multiple pipelines (lost on downgrade to Growth), custom stages, Kanban with configurable cards, weighted pipeline, **rotten deals** by age, products auto-calculating deal value, forecasting with up to 5 categories (2 built-in + 3 custom, Enterprise), Freddy deal insights (likely to close / trending / at risk / gone cold / neutral), editable lost-reason dropdown, deal teams ([forecasting](https://crmsupport.freshworks.com/support/solutions/articles/50000002881-how-to-predict-revenue-from-your-team-)). | Pro+ / Ent | Native |
| D. Activities | Tasks, appointments, call logs, notes, custom sales activities with outcomes (Pro+); two-way Google/Office 365 calendar sync; mobile check-in and voice notes. Booking links and recurring tasks **not found**. | Growth+ | Native |
| E. Communication | Gmail/M365 two-way or one-way sync, custom IMAP/SMTP; bulk email with conflicting limits (250/1,000/5,000 per user per day vs per-account scaling). Built-in phone (Freshcaller) with recording ($0.003/min extra), masking, phone credits. **WhatsApp** via Admin > Channels > WhatsApp with Meta embedded signup, up to 25 numbers, unverified businesses limited to 250 business-initiated conversations/24 h; templates managed in Meta WhatsApp Manager. SMS via integrated provider; Apple Business Chat ([WhatsApp onboarding](https://crmsupport.freshworks.com/support/solutions/articles/50000004446-integrating-your-whatsapp-business-account)). | Growth+ | Native (Freshworks infra) |
| F. Workflow automation | Triggers: created, created/updated (Growth+), scheduled daily/weekly/monthly (Pro+); up to **10 conditions and 5 actions**; workflows run sequentially in list order and the chain stops at the bottom, so the last cannot re-trigger the first. Caps Growth 20, Pro 50. Webhooks with test payloads; no documented CRM-side log or retry policy. Sequences Pro 10 / Ent 25 per user with exits on reply, unsubscribe, bounce ([workflows](https://crmsupport.freshworks.com/support/solutions/articles/50000002143-how-to-configure-a-workflow-)). | Growth+ | Native |
| G. Marketing | Suite/Freshmarketer: email builder, journeys, segments, landing pages, pop-ups, CRO add-on, WhatsApp/SMS campaigns, attribution reports; capacity by marketing contacts. | Suite | Native (Suite) |
| H. Support | **No native ticketing.** Freshdesk integration syncs contacts and shows tickets on contacts and in a Tickets module (sync every 15 min, older KB says 12 h). | Integration | 🔌 |
| I. Reports | Standard, custom, attribution, conversion, win-loss; advanced metrics Pro+; forecasting insights Enterprise. | Growth+ | Native |
| J. Users/permissions | Custom roles (Pro+, 50) with per-action data scope (all / territory or group / owned); record teams; territory hierarchy; record types; field permissions editable/read-only/hidden (Enterprise); audit logs and sandbox Enterprise. ISO 27001:2022, SOC 2 Type 2; data centres US, EU, India, Australia, ME ([roles](https://crmsupport.freshworks.com/support/solutions/articles/50000002412-how-to-configure-roles-and-manage-user-permissions-)). | Pro+ / Ent | Native |
| K. Customization | REST API with per-user `Token token=` keys (no OAuth described); 1,000/2,000/5,000 calls per hour by plan per KB vs flat 1,000/h per API docs; bulk upsert ≤100 entities, ≤10 concurrent jobs; FDK apps with serverless product events and entity storage (5 entities × 10,000 records per app). | All | Native |
| L. AI (Freddy) | Contact scoring, deal insights and AI sales emails on Pro; forecasting insights on Enterprise; duplicate detection, out-of-office detection, contact/account summaries with email sentiment. Freddy "available from Pro at no extra cost" ([Freshworks AI guide](https://www.freshworks.com/sales/ai-guide/)); customer-facing AI Agent at $49/100 sessions. | Pro+ | Native (bundled) |
| M. Additional | CPQ/documents with templates and Dropbox Sign (max 50 signatures per account), multi-currency with automatic conversion, multi-language UI, mobile offline, GDPR "forget" endpoint. Invoices, orders, portal and backup/restore **not found**. | Add-on | Native / 💲 |

**UI patterns.** Kanban deal board with configurable cards; record pages with summary section, details, activity timeline and **highlight cards**; Account 360 tabs; deal timeline view; activities dashboard ([features](https://www.freshworks.com/crm/features/)).

**Strengths.** Lowest entry price with AI bundled from Pro; rotten-deal aging; WhatsApp and phone on Freshworks infrastructure; sequential workflow ordering that structurally prevents cross-workflow loops; 25-account contact model.

**Weaknesses.** No native leads object or ticketing; small automation limits (10 conditions, 5 actions, 20/50 workflows); no documented webhook retries or execution log; no approvals; per-user API keys; conflicting and dated KB documentation.

### 2.7 What the six profiles add up to

Reading the six profiles side by side, two observations dominate. First, the **base CRM is commoditised**: every product has leads or lead-equivalents, contacts, accounts, multiple pipelines, Kanban, tasks, email sync, round-robin and rule-based automation, and differences lie in quotas rather than presence. Second, **the money sits in the edges**: WhatsApp and SMS (add-ons or plan-gated everywhere), routing sophistication (LeadSquared's paid Distribution Engine, Salesforce's Omni-Channel), automation reliability (webhook retries are documented only by HubSpot, LeadSquared and Salesforce's Outbound Messages), and AI (metered by credits at every vendor). A new entrant targeting Indian and emerging-market SMBs can therefore win by including, in a mid-priced base plan, what competitors sell as edges.

---

## Part 3. Feature-by-feature comparison matrix

**Legend:** ✅ Native · ◐ Partial · 🔌 Integration (marketplace app or external provider) · 💲 Paid add-on or separate product · ❌ Not supported · 📶 Plan-dependent (available only on some tiers) · ? Not verified in the notes. Symbols can combine (for example ✅📶 = native but tier-gated). Column abbreviations: **ZO** Zoho CRM, **OD** Odoo, **HS** HubSpot, **LSQ** LeadSquared, **SF** Salesforce Sales Cloud, **FS** Freshsales. "Free/basic" states whether the feature is usable on the vendor's free or entry plan.

### 3.1 Plans and entry points

| Item | ZO | OD | HS | LSQ | SF | FS |
|---|---|---|---|---|---|---|
| Free plan | ✅ 3 users | ✅ One App Free, unlimited users | ✅ 2 users, 1,000 contacts | ❌ | ✅ Free Suite | ❌ (legacy only) |
| Entry paid price | $14 [3P] / ₹800 | CAD 35.20 (≈US$31.10) | $20 list ($7 promo) Starter | ₹2,500 | $25 Starter | $9 Growth |
| Mid-market price | $40 Enterprise [3P] | CAD 57.90 Custom | $100–150 Sales seat + onboarding | ₹5,000 Super | $195 Core | $59 Enterprise |
| Mandatory onboarding fee | ? | ❌ (services extra) | 💲 $1,500–$7,000 Pro/Ent | ? | ? | ? |
| AI metering | 💲 Zia Agents by LLM tokens | 📶 "Agentic AI" on Custom | 💲 Credits $0.01 | 💲 Lumen credits 1/4/10 | 💲 Flex $500/100K | 💲 AI Agent $49/100 sessions |

Sources: [Zoho pricing](https://www.zoho.com/crm/zohocrm-pricing.html), [Odoo pricing](https://www.odoo.com/pricing), [HubSpot catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog), [LeadSquared pricing](https://www.leadsquared.com/sales-crm-pricing/), [Salesforce pricing](https://www.salesforce.com/sales/pricing/), [Freshsales pricing](https://www.freshworks.com/crm/pricing/).

### 3.2 Lead management

| Feature | ZO | OD | HS | LSQ | SF | FS | Best implementation | Free/basic | Key limitation |
|---|---|---|---|---|---|---|---|---|---|
| Web form capture | ✅📶 (F 1 → U 100 forms/module) | ? (website_crm believed native) | ✅ | ✅ | ✅ Web-to-Lead | ✅ | SF/LSQ: hosted + embeddable, auto-assignment on submit | ZO, HS, SF yes | SF 500 leads/24 h |
| Email-to-lead | ✅📶 parser E+ | ✅ mail gateway alias | ? | ✅ / 💲 AI parser | ❌ (Apex/Flow/app) | ◐ convert emails to contacts | OD: alias per team → lead | OD yes | SF has none natively |
| Facebook/Instagram Lead Ads | 🔌 (Social; no Meta Lead ID stored) | ? (believed absent) | ✅ Lead Sync (no Lead ID stored) | 💲🔌 connector, 50 forms | ? | ? | Store `leadgen_id` for CAPI (no vendor does) | — | HS/ZO lose Lead ID |
| Round-robin | ✅📶 S+ (simple rotation) | ✅ quota RR | 📶 Sales Pro+ rotation | ✅ card / 💲 DE | ◐ no toggle | 📶 Pro+ | LSQ Distribution Engine | OD yes | ZO only on import/form/API |
| Availability / capacity routing | ◐ online status/shift | ◐ capacity quota only | ◐ load balanced | 💲 DE: check-in, workday, holiday, leave, load | ◐ Omni-Channel | ❌ (Freshdesk only) | LSQ DE | none | Paid or partial everywhere |
| SLA-based reassignment | ◐ Blueprint SLA escalations | ? | ? | 💲 DE: first-response SLA, max 3 reassigns | ◐ Case escalation only | ? | LSQ DE | none | Only LSQ does it for leads |
| Rule-based scoring | ✅📶 S+ | ? | ✅📶 Pro+ (fit/engagement/combined) | ✅ 3 score types | ? (Account Engagement) | ? | HS scoring tool (decay, caps, A1–C3) | LSQ base | HS needs Pro+ |
| Predictive scoring | 📶 Zia P+ | ✅ naive Bayes (Community) | 📶 AI scores Marketing Ent | ❌ not documented | 📶 Einstein | 📶 Freddy Pro+ | OD: transparent, per team | OD yes | SF needs ~1,000 leads/120 conversions |
| Duplicate check on create | ✅ unique fields | ✅ potential duplicates | ✅ email/domain + 10 unique props | ✅ 3 unique fields, phone normalised | ✅ matching + duplicate rules (fuzzy) | ✅ Freddy flags | SF matching rules + LSQ phone normalisation | all | HS uniqueness not on forms |
| Merge | ✅ de-dup tool (admin) | ✅ ≤5 records | ✅ pairs; bulk 💲 Data Hub | ✅ ≤20, irreversible | ✅ ≤3 | ✅ bulk, irreversible | LSQ (20, field pick, activity move) | all | HS/LSQ/FS merges cannot be undone |
| Lead conversion with field mapping | ✅ | ✅ (type flip) | ◐ Lead object qualifies | ◐ stage/opportunity | ✅ Account+Contact+Opp | ◐ lifecycle stage | SF mapping + OD single-table cheap flip | ZO, OD, SF | SF converted lead read-only |
| Enrichment | ✅📶 S+ 500/user | 💲 IAP credits | 💲 credits | ? | 🔌 AppExchange | ✅ auto-profile | ZO bundled quota | FS yes | SF Data.com retired |

Sources: [Zoho assignment](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/assignment-rules/articles/set-assignment-rules), [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py), [HubSpot rotation](https://knowledge.hubspot.com/workflows/assign-and-rotate-record-owners-using-workflows), [LeadSquared DE](https://help.leadsquared.com/distribution-engine/), [Salesforce matching](https://help.salesforce.com/s/articleView?id=sf.matching_rules_matching_methods.htm&type=5), [Freshsales auto-assign](https://crmsupport.freshworks.com/support/solutions/articles/50000002703-how-to-auto-assign-records-to-users-sales-owners-), [Meta Lead ID](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration/how-to-find-the-lead-id).

### 3.3 Contacts, accounts and data model

| Feature | ZO | OD | HS | LSQ | SF | FS | Best implementation | Free/basic | Key limitation |
|---|---|---|---|---|---|---|---|---|---|
| Separate Account object | ✅ | ◐ `res.partner` with `is_company` | ✅ Companies | 💲 Accounts (support-enabled) | ✅ | ✅ | SF/HS | ZO, HS, SF | LSQ Accounts exclude Object Types |
| Contact ↔ many accounts | ? | ◐ single `parent_id` [INF] | ✅ labelled associations | ? | ✅ `AccountContactRelation` | ✅ up to 25 | HS labels with cardinality | HS (labels Pro+) | FS hard cap 25 |
| Account hierarchy | ? | ✅ `parent_id` | ◐ paired labels [INF] | ? | ✅ `ParentId` | ✅ 25 levels / 250 children | FS depth; SF hierarchy UI | — | SF hierarchy doesn't drive sharing |
| Custom fields | ✅📶 S 10 → U 500/module | 📶 Studio (Custom) | ✅ 1,000/object Pro+ | ✅ 75 lead fields + CFS | ✅ PE 100 / EE 500 / UE 800 | ✅ 150/object Growth | HS/SF | ZO none on Free | ZO Free has none |
| Custom objects | 📶 S 10 → U 500 | 📶 Studio | 📶 Enterprise (10 defs, 1M records) | 💲 Object Types (NextGen) | ✅ EE 200 | 📶 Ent 20 modules | SF metadata objects | none | HS Ent-only |
| Segments / lists | ✅ views | ✅ saved filters | ✅ active/static segments | ✅ static/dynamic/refreshable + Smart Views | ✅ list views | ✅ smart segments | LSQ Smart Views as work queues | all | — |
| Tags | ✅ | ✅ | ✅ object tags Pro 50 | ◐ marketing tags only | ✅ Topics | ✅ | — | most | LSQ lacks record tags |
| Restore deleted records | ✅ recycle bin | ◐ archive (`active=False`) | ✅ 90 days | ? | ✅ 15 days | ? | HS 90-day restore | HS all plans | SF 15 days |

Sources: [Zoho comparison](https://www.zoho.com/crm/comparison.html), [HubSpot associations](https://knowledge.hubspot.com/object-settings/create-and-use-association-labels), [HubSpot restore](https://knowledge.hubspot.com/records/restore-deleted-records), [LeadSquared Object Types](https://help.leadsquared.com/object-types-feature-guide/), [Salesforce sharing](https://architect.salesforce.com/fundamentals/platform-sharing-architecture), [Freshsales hierarchy](https://crmsupport.freshworks.com/support/solutions/articles/50000008694-account-hierarchy).

### 3.4 Pipeline and opportunities

| Feature | ZO | OD | HS | LSQ | SF | FS | Best implementation | Free/basic | Key limitation |
|---|---|---|---|---|---|---|---|---|---|
| Multiple pipelines | 📶 S 5 → U 50 | ✅ per-team stages | 📶 Starter 15 → Ent 350 | 💲 Opportunity Types | ✅ Sales Processes | 📶 Pro+ | HS shared pipeline objects | OD | HS Free has 0 custom |
| Kanban board | ✅ (F 1 view) | ✅ | ✅ board view | ? | ✅ list Kanban | ✅ | ZO Kanban on any module | all except LSQ (?) | LSQ grid-first |
| Stage probability / weighted value | ? | ✅ `prorated_revenue` | ✅ | ? | ✅ DefaultProbability | ✅ weighted | SF stage metadata | OD, HS | — |
| Stage gating (required fields) | ✅📶 Blueprint P+ | ? | ✅ required stage properties | ◐ mandatory status comments | ✅ validation + Path key fields | ? | ZO Blueprint (Before/During/After) | HS | Blueprint not on S |
| Stage history | ? | ✅ tracked `stage_id` | ? (date entered/exited [INF]) | ? | ✅ `OpportunityHistory` | ◐ deal timeline view | SF history object | OD | Often not verified |
| Forecasting with categories | 📶 S+ | ◐ forecast view [INF] | 📶 Pro+ (Pipeline/Best/Commit/Won) | ? (not found) | 📶 Pro Suite+ collaborative | 📶 Ent (5 categories) | SF collaborative forecasts | none free | LSQ none found |
| Stale/rotten deals | ◐ Zia anomaly E+ | ? | ? | ? | ◐ Pipeline Inspection highlights | ✅ rotten deals | FS rotten-deal age | FS Growth | — |
| Won/lost reasons | ? | ✅ `lost_reason_id` | ? | ◐ stages under Won/Lost | ❌ no standard field | ✅ lost-reason dropdown | OD/FS | OD, FS | SF needs custom field |
| Deal teams / splits | ? | ? | ? | ◐ collaboration | ✅ teams + splits | ✅ deal teams | SF splits | — | — |
| Quotes / CPQ | 📶 P+ | ✅ Sales app | 💲 Revenue Hub | ◐ quote creation listed | 📶 quoting Pro / 💲 Revenue Cloud | 💲 Branded documents | OD integrated quote → invoice | OD | HS/SF/FS paid |

Sources: [Zoho Blueprint](https://help.zoho.com/portal/en/kb/crm/process-management/blueprint/articles/design-a-blueprint), [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py), [HubSpot pipelines](https://knowledge.hubspot.com/object-settings/set-up-and-customize-pipelines), [HubSpot forecast](https://knowledge.hubspot.com/forecast/set-up-the-forecast-tool), [LeadSquared opportunity types](https://help.leadsquared.com/opportunity-types-configuration/), [Salesforce stages](https://help.salesforce.com/s/articleView?id=sf.customize_oppstages.htm&type=5), [Freshsales features](https://www.freshworks.com/crm/features/).

### 3.5 Activities and sales execution

| Feature | ZO | OD | HS | LSQ | SF | FS | Best implementation | Free/basic | Key limitation |
|---|---|---|---|---|---|---|---|---|---|
| Tasks, calls, meetings, notes | ✅ | ✅ `mail.activity` | ✅ engagements | ✅ | ✅ Task/Event | ✅ | SF polymorphic WhoId/WhatId | all | — |
| Activity chaining / plans | ? | ✅ chaining + plans | ? | ◐ via automation | ◐ cadences | ◐ sequences | OD activity plans | OD | — |
| Recurring tasks | ? | ◐ calendar events | ? | ✅ appointments only | ✅ | ? | SF | — | LSQ To-dos can't recur |
| 2-way calendar sync | ✅📶 S+ | ? | ✅ Gmail/O365 | 💲🔌 connector | ✅ EAC | ✅ Google/O365 | HS/FS | HS | LSQ syncs appointments only |
| Booking links | ? | ? (Appointments) | ✅ one-on-one free; RR Starter+ | ◐ chatbot booking | 💲 Scheduler | ? | HS rotation-aware meetings | HS free | SF paid |
| Sequences / cadences | 📶 S+ cadences | ◐ plans | 📶 Pro+ (5,000/account) | ◐ automation | 💲 Sales Engagement | 📶 Pro+ | HS/FS with exit rules | none | — |
| Field sales (check-in, geofence, offline) | ? | ? | ? | ✅ (Journeys 💲) | ◐ Maps (Max) | ◐ mobile check-in | LSQ | LSQ base | Unique to LSQ |

Sources: [Odoo crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml), [HubSpot scheduling](https://knowledge.hubspot.com/meetings-tool/create-and-edit-scheduling-pages), [LeadSquared tasks](https://help.leadsquared.com/tasks-feature-guide/), [LeadSquared geofencing](https://help.leadsquared.com/leadsquareds-geofencing/), [Salesforce activities](https://help.salesforce.com/s/articleView?id=sf.activities.htm&type=5), [Freshsales calendar sync](https://crmsupport.freshworks.com/support/solutions/articles/50000008780-calendar-sync).

### 3.6 Communication channels

| Feature | ZO | OD | HS | LSQ | SF | FS | Best implementation | Free/basic | Key limitation |
|---|---|---|---|---|---|---|---|---|---|
| Email 2-way sync | ✅ | ✅ gateway/aliases | ✅ | ✅ | ✅ (EAC not reportable) | ✅ | FS/HS | most | SF EAC data outside records |
| Mass email | 📶 S 250 → U 2,000/day/org | ✅ app | 📶 Marketing Hub | ✅ credits | 📶 EE 1,000 / UE 5,000 | 📶 conflicting caps | LSQ bot-filtered tracking | — | quotas |
| WhatsApp | ◐ native, no bulk/bots | 💲 Enterprise-only | 📶 Mkt/Service Pro+, 1,000 templates/mo | 🔌💲 18 BSPs incl. Cloud API | 💲 Service Messaging, embedded WABA only | ✅ Freshchat, 25 numbers | LSQ provider-agnostic + bulk + inbox | none | Every vendor gates it |
| SMS | 🔌 Marketplace (SMS Magic) | 💲 IAP credits | ◐ [INF] add-on | 🔌 ~31 Indian DLT providers | 💲 Messaging | 🔌 integrated provider | LSQ DLT-aware connectors | none | ZO not native |
| Telephony / click-to-call | ✅📶 S+ / 🔌 PhoneBridge | ✅ Phone (SIP/WebRTC) | ✅ 500–12,000 min | 🔌 UTC + Exotel/Ozonetel/Knowlarity | 🔌 Open CTI / 💲 Dialer, Voice | ✅ Freshcaller credits | LSQ UTC + agent popup; SF Open CTI | HS Starter | India needs licensed operators |
| Live chat / bots | 💲 SalesIQ | ✅ Live Chat (+AI agent v19) | ✅ chat + bots | 💲 Converse / Chatbot | 💲 Messaging / Agentforce | ✅ Freshchat | HS | HS | — |
| Social DMs | 💲 Zoho Social | 📶 Social Marketing Ent | ◐ [INF] Messenger/IG | ? | 💲 Messaging | ? | — | — | Social Studio retired (SF) |
| Unified inbox | ◐ | ◐ Discuss | ✅ conversations inbox | 💲 Converse | 💲 Service Console | ? | HS | HS | — |
| Call transcription / AI analysis | ✅ Zia | ✅ v19 when available | 📶 Pro 750 h / Ent 1,500 h | 💲 Notespark (20+ languages) | 💲 ECI / Revenue Intelligence $220 | ? | LSQ Indic languages | — | — |

Sources: [Zoho WhatsApp](https://help.zoho.com/portal/en/kb/crm/connect-with-customers/business-messaging/articles/business-messaging-using-whatsapp-for-business-integration-with-zoho-crm), [Zoho One channels](https://www.zoho.com/one/guides/channels.html), [Odoo WhatsApp](https://www.odoo.com/documentation/19.0/applications/productivity/whatsapp.html), [HubSpot WhatsApp](https://knowledge.hubspot.com/inbox/connect-whatsapp-to-the-conversations-inbox), [LeadSquared WhatsApp](https://help.leadsquared.com/whatsapp-business-messaging-connector/), [Salesforce WhatsApp](https://trailhead.salesforce.com/content/learn/modules/whatsapp-for-service-cloud/get-started-with-whatsapp), [Freshsales WhatsApp](https://crmsupport.freshworks.com/support/solutions/articles/50000004446-integrating-your-whatsapp-business-account).

### 3.7 Workflow automation

| Feature | ZO | OD | HS | LSQ | SF | FS | Best implementation | Free/basic | Key limitation |
|---|---|---|---|---|---|---|---|---|---|
| Record-triggered rules | ✅ F 10 → U 150/module | ✅ 18 trigger types | ✅📶 Starter 50 restricted → Ent 1,000 | ✅ | ✅ Flow | ✅ Growth 20, Pro 50 | SF Flow / ZO rules | ZO, OD | FS small caps |
| Scheduled / delayed actions | ✅ up to 5 per rule, auto-reschedule | ✅ cron, 1–240 min granularity | ✅ [INF] delays | ✅ Wait cards ≤400 days | ✅ scheduled paths | 📶 Pro+ scheduled triggers | ZO (reschedule on date change) | ZO | OD polling lag |
| Multi-branch conditions | ✅ 5–10 branches, first match | ◐ single domain filter | ✅ [INF] | ✅ Multi If/Else | ✅ decisions | ◐ conditions only | LSQ/ZO | ZO | — |
| Outbound webhook action | ✅ S 25k → U 1M/day | ◐ [INF] server action | 💲 Data Hub Pro+ | ✅ 3/30 webhooks | ✅ Outbound Message / callouts | ✅ | ZO volume | ZO S | HS paywall |
| Documented retries | ? | ❌ log and skip | ✅ 3 days, ≤8 h interval | ✅ 0–3 × 5 min | ✅ OM 24 h; event retries ≤9 | ? | HS | — | ZO/FS silent |
| Execution log / failure UI | ◐ audit + usage tab | ❌ server logs only | ? [INF] action logs | ✅ Failure Report + retry | ✅ Paused & Failed Interviews | ? | LSQ failure report | LSQ | OD weakest |
| Loop guards | ✅ 2 self / 3 cross-rule | ? | ? | ✅ 50 triggers/lead/day | ✅ re-fire once rules | ✅ list order stops chain | ZO + LSQ combined | ZO | — |
| Approvals | 📶 E+ | 📶 Studio [INF] | ◐ pipeline rules approvals | 💲 6-level connector | ✅ approval processes / orchestration | ? | SF/LSQ | — | FS none found |
| Custom code | ✅ Deluge | ✅ Python (not Online) | 💲 Node 24, 20 s | ✅ Lapps | ✅ Apex | ✅ FDK serverless | SF/LSQ | — | HS paywall |
| Inbound webhook trigger | ? | ✅ `/web/hook/<uuid>` | 📶 Data Hub Pro 10 / Ent 100 | ◐ UDS/Lapps | ◐ Platform Events/API | ? | OD | OD | — |

Sources: [Zoho workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules), [base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py), [HubSpot webhooks](https://knowledge.hubspot.com/workflows/how-do-i-use-webhooks-with-hubspot-workflows), [LeadSquared custom actions](https://help.leadsquared.com/automation-actions-custom/), [Salesforce Flow fault handling](https://help.salesforce.com/s/articleView?id=sf.flow_build_logic_fault.htm&type=5), [Freshsales workflows](https://crmsupport.freshworks.com/support/solutions/articles/50000002143-how-to-configure-a-workflow-).

### 3.8 Marketing and support

| Feature | ZO | OD | HS | LSQ | SF | FS | Best implementation | Free/basic | Key limitation |
|---|---|---|---|---|---|---|---|---|---|
| Email campaigns | 💲 Campaigns (CRM Plus) | ✅ Email Marketing app | ✅📶 free 2,000 sends; hub tiers | ✅ | ◐ Starter / 💲 Marketing Cloud | ✅ Suite (500 contacts) | HS | HS free | ZO separate product |
| Landing pages | 💲 CRM Plus Ent | ✅ Website | ✅ | 💲 Landing Pages Pro | 💲 | ✅ Suite | HS | — | — |
| Journeys / nurture | 📶 CommandCenter P+ | 💲 Marketing Automation (Ent) | 📶 Marketing Pro+ | ✅ automation | 💲 Pardot / MC | ✅ Suite journeys | HS | — | — |
| UTM capture | ◐ via SalesIQ | ✅ UTM fields [INF] | ? [INF] original source | ✅ auto-mapped | ◐ campaigns | ? | LSQ automatic mapping | LSQ | — |
| Attribution | ? | ? | 📶 multi-touch Ent | ? (not found) | ✅ Campaign Influence | ✅ attribution reports | SF influence models | — | — |
| Ticketing | ◐ Cases / 💲 Desk | 📶 Helpdesk (Ent [INF]) | 💲 Service Hub | 💲 Service CRM | 💲 Service Cloud | 🔌 Freshdesk | SF/LSQ SLA engines | none | always separate |
| SLA policies | ◐ Blueprint SLA | ✅ Helpdesk SLAs | ? | 💲 first/next/resolution | 💲 Entitlements/Milestones | 🔌 | LSQ/SF | — | — |
| Knowledge base | ? | 📶 Knowledge | 📶 Service Pro 1 KB / Ent 25 | ◐ AI knowledge bot | 💲 Lightning Knowledge | 🔌 | HS | — | — |
| Customer portal | 📶 P+ (1,000 invites) | ✅ portal [INF] | ? | 💲 Portals | 💲 Experience Cloud $10/login | ? | LSQ application portals | — | — |

Sources: [HubSpot Marketing pricing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual), [LeadSquared UTM](https://help.leadsquared.com/capturing-utm-parameters/), [Salesforce campaigns](https://help.salesforce.com/s/articleView?id=sf.campaigns_influence_customizable.htm&type=5), [LeadSquared SLA](https://help.leadsquared.com/service-crm/service-level-agreement-sla-configuration/), [Odoo SLA](https://www.odoo.com/documentation/19.0/applications/services/helpdesk/overview/sla.html), [Freshdesk integration](https://crmsupport.freshworks.com/support/solutions/articles/50000002457-how-to-integrate-freshsales-with-freshdesk-).

### 3.9 Reporting, permissions and platform

| Feature | ZO | OD | HS | LSQ | SF | FS | Best implementation | Free/basic | Key limitation |
|---|---|---|---|---|---|---|---|---|---|
| Custom reports | 📶 S 100, P+ unlimited | ✅ pivot/graph/cohort | 📶 Pro 100 / Ent 500 | 📶 BYOR 2–5/user; 💲 SIERA | ✅ report types, 4 formats | 📶 | SF report types; OD pivots | OD | LSQ rationed |
| Dashboards | ✅ | ✅ | ✅ Free 10 → Ent 100 | ✅ 25 dashlets | ✅ 20 components, dynamic | ✅ | SF dynamic running user | most | SF 2,000-row view cap |
| Role hierarchy visibility | ✅ | ◐ groups only | ◐ teams | ✅ sales groups | ✅ | ◐ territory hierarchy | SF | ZO (2 roles Free) | — |
| Criteria sharing rules | 📶 E+ | ✅ domain record rules | ◐ scope-based only | ◐ time-bound lead share | ✅ owner 300 / criteria 50 | ◐ record teams | SF | OD | ZO E+ only |
| Field-level security | ✅ | ✅ [INF] `groups=` | 📶 Ent [INF] | ✅ templates | ✅ | 📶 Ent | SF | — | — |
| Audit log | ✅ (60 days vs 3 years conflict) | ◐ chatter tracking | 📶 sensitive permission | ✅ + 💲 field audit | ✅ setup 180 days / 💲 Field Audit Trail | 📶 Ent | SF Shield | — | OD no full log |
| SSO / MFA | ? | ? [INF] TOTP | ? [INF] | ✅ Google/ADFS/Azure/Okta + 2FA | ✅ SAML/OIDC, MFA required | ✅ org SSO | SF | — | — |
| Sandbox | 📶 E+ | ◐ Odoo.sh staging [INF] | 📶 Smart CRM Ent | 💲 Sandbox v2 | ✅ | 📶 Ent | LSQ Safe Mode sandbox | — | — |
| Public REST API | ✅ (Free 5,000/day) | 📶 Custom plan only | ✅ | ✅ per-user keys | 📶 [DNR] historically add-on on Professional | ✅ per-user keys | HS/ZO | ZO, HS | OD Custom-only |
| OAuth for third-party apps | ✅ | ◐ API keys | ✅ | ? (not found) | ✅ Connected Apps | ? (not described) | HS/SF | — | LSQ/FS key-based |
| Outbound event webhooks | ✅ Notifications API | ◐ server actions | ✅ app webhooks, 10 retries/24 h | ✅ 3 attempts, 10-day history | ✅ CDC/Platform Events | ✅ | HS | HS | — |
| Data residency choice | ? | ? | ✅ US/CA/AU/EU | ✅ 7 regions incl. 2 India | ✅ Hyperforce / EU zone | ✅ US/EU/IN/AU/ME | LSQ India regions | — | — |

Sources: [Zoho API limits](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html), [Odoo external API](https://www.odoo.com/documentation/19.0/developer/reference/external_api.html), [HubSpot permissions](https://knowledge.hubspot.com/user-management/hubspot-user-permissions-guide), [HubSpot usage guidelines](https://developers.hubspot.com/docs/developer-tooling/platform/usage-guidelines), [LeadSquared security](https://help.leadsquared.com/summary-of-leadsquared-security-features/), [Salesforce reports](https://help.salesforce.com/s/articleView?id=sf.reports_limits.htm&type=5), [Freshsales API](https://developers.freshworks.com/crm/api/).

### 3.10 AI

| Feature | ZO | OD | HS | LSQ | SF | FS | Best implementation | Free/basic | Key limitation |
|---|---|---|---|---|---|---|---|---|---|
| Email drafting | ✅📶 smart prompt | ✅ v19 "Draft with Odoo AI" | ✅ | 💲 GenAI (not on NextGen) | 📶 Agentforce | 📶 Pro | — | — | LSQ not on NextGen |
| Record / call summaries | ✅ | ✅ chatter summary | ? | 💲 Notespark / ticket summary | ✅ | ✅ contact/account summaries | FS summaries with sentiment | — | — |
| Copilot that takes actions | 💲 Zia Agents | 📶 agents act in DB (Custom) | 💲 Breeze Assistant/agents | 💲 Lumen (77 actions, confirms destructive ops) | 💲 Agentforce | ? | LSQ (permission-aware, confirmation) | — | All metered |
| NL → report/query | ✅ | ✅ NL search → domain | ? | 💲 Lumen Reporting (10 credits) | ? | ? | ZO | — | — |
| Bring-your-own LLM key | ✅ BYOK OpenAI | ✅ own Gemini | ? | ? | ? | ? | ZO | — | — |
| Trust layer (masking, grounding with sharing) | ? | ? | ? | ◐ respects permissions | ✅ Einstein Trust Layer | ? | SF | — | — |
| Pricing model | LLM tokens | plan inclusion | credits + outcome pricing | credits per request | Flex credits / per conversation / per user | sessions | HS outcome-based | — | — |

Sources: [Zoho AI features](https://www.zoho.com/crm/ai-features-in-zoho-crm.html), [Odoo 19 notes](https://odoo.com/odoo-19-release-notes), [HubSpot credits](https://knowledge.hubspot.com/account-management/understand-hubspot-credits-and-billing), [LeadSquared Lumen](https://help.leadsquared.com/leadsquared-lumen/), [Einstein Trust Layer](https://help.salesforce.com/s/articleView?id=ai.generative_ai_trust_layer.htm&type=5), [Freshsales Freddy summaries](https://crmsupport.freshworks.com/support/solutions/articles/50000010085-how-to-use-freddy-powered-summaries-in-freshsales-).

### 3.11 Reading the matrix

The columns with the most ✅ for core sales work are Salesforce and Zoho, but most of their ✅ cells are 📶 tier-gated. The cells with the most 💲 and 🔌 are communication (WhatsApp, SMS, chat) and support, which confirms where buyers pay extra. The densest ? cells cluster in Freshsales and LeadSquared pipeline features (forecasting, stage history), reflecting thinner public documentation rather than confirmed absence; treat them as gaps to validate with a trial account before claiming superiority in marketing material.

---

## Part 4. How these CRMs actually work: implementation deep dives

This part explains mechanisms rather than features. Every subsection marks what is confirmed ([VOD], [VSC], [DNR]) and what is inferred ([INF]).

### 4.1 Lead assignment and round-robin: six designs, one spectrum

**Odoo: weighted-random to teams, then quota round-robin to members [VSC].** Odoo's algorithm is the only one whose code was read. It runs from a cron `_cron_assign_leads(force_quota=False, creation_delta_days=7)` or a manager-only button `action_assign_leads()` (which forces quotas and ignores creation age), both calling `_action_assign_leads` ([crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)). The logic in pseudocode:

```text
# Stage 1: allocate unassigned leads to teams
candidates = leads where team_id IS NULL and user_id IS NULL
             and stage not won
             and create_date <= now - crm.assignment.delay hours (default 0)
             and (creation_delta_days = 0 or create_date >= now - creation_delta_days)
for lead in candidates:
    eligible_teams = teams whose assignment_domain matches lead
    team = random.choices(eligible_teams, weights=[t.assignment_max for t in eligible_teams])
    dedupe: find duplicates by email (_get_lead_duplicates) and merge into one head lead
    assign lead.team_id = team ; commit every crm.assignment.commit.bundle (default 100)

# Stage 2: assign team leads to members and convert to opportunities
members = team members not opted-out, quota > 0
          where daily_quota = round_half_up(assignment_max / 30) - leads assigned in last 24h
          (assignment_max = "Average Leads Capacity (on 30 days)", default 30)
members sorted by quota, random tie-break -> queue
for lead in team leads sorted by probability DESC:
    member = first member in queue whose assignment_domain matches lead
    convert_opportunity(partner, user_ids=[member]); member.quota -= 1
    move member to end of queue           # round-robin
```

The team-level weight is the sum of member capacities, so bigger teams receive proportionally more leads. Leads with the highest predicted probability are handed out first, so the best leads reach members while quotas are fresh. **Edge case [INF from the VSC formula]:** a member with capacity below 15 per 30 days rounds to a daily quota of 0 and receives no automatic leads unless a manager forces assignment. Odoo 19 adds "priority filters (e.g., languages)" ([Odoo 19 notes](https://odoo.com/odoo-19-release-notes)).

**Zoho: ordered rule entries with rotation and default fallback [VOD].** Each module has assignment rules with ordered entries (drag-and-drop order); each entry has up to 25 criteria and assigns to users, roles or groups in round-robin, by condition, or by Zia suggestion. Optional availability checks consult online status (web login, up to 5 minutes lag) and/or shift timing; an unavailable, deactivated or deleted target sends the record to the **default user**, not to the next person in the rotation. Rules run only for import, web form and API ([Zoho assignment rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/assignment-rules/articles/set-assignment-rules)). Assignment rules run first in Zoho's global automation order (4.2).

**HubSpot: rotation as a workflow action [VOD].** "Rotate record to owner" assigns via the owner property or a custom user property to specific users or teams using load balanced, round robin or random distribution, with only active Sales/Service seat holders eligible and "only one object rotated at a time to ensure fairness". If no eligible user exists, the record stays unowned ([HubSpot rotation](https://knowledge.hubspot.com/workflows/assign-and-rotate-record-owners-using-workflows), search snippet). Meeting round-robin is a separate mechanism whose "meeting rotation" shows only the next user's slots.

**LeadSquared Distribution Engine: the most complete routing engine [VOD].** Rules have four steps: criteria (record type, entry event, grouped AND/OR conditions, entry hours), user selection (static, dynamic by user properties, teams, sales groups or ACE performance), method (Round Robin, Weighted, Load Balanced) and fallback/SLA. Rules are evaluated by priority, first match wins, global or team-specific. Method mechanics are explicit: the round-robin cycle **never resets daily**; unavailable users are skipped and rejoin later; weighted mode is an **interleaved weighted round-robin** (weights A3/B2/C1 give A>B>C>A>B>A); load balancing uses either "Assignment Count" over a calibration period with catch-up for late joiners, or "Current Workload" (open records in chosen stages); ties fall back to round-robin. Availability can require check-in, "Available" status, workday template, holiday calendar and leave tracker. The SLA picks a first-response action (activity added, task completed, stage or field change) and a time; on breach the record goes to the next available user with a fresh timer, up to 3 reassignment attempts by default, or to a default user. After-hours records queue and release FIFO or LIFO. An automation can hand a record to the engine and pause until a callback; after 10 minutes the card's default user receives it ([Distribution Engine](https://help.leadsquared.com/distribution-engine/); [methods](https://help.leadsquared.com/distribution-methods-in-distribution-engine/)).

**Freshsales: priority-ordered rules with round-robin [VOD].** Conditions use AND/OR logic; assignment is round-robin among selected users; the highest-priority matching rule wins; a rule without conditions is a catch-all; territory scope is optional ([Freshsales auto-assign](https://crmsupport.freshworks.com/support/solutions/articles/50000002703-how-to-auto-assign-records-to-users-sales-owners-)). Capacity-based assignment exists only in Freshdesk/Freshchat.

**Salesforce: assignment rules plus patterns, no toggle [DNR].** One active rule per object with ordered entries (first match, else default owner) assigns to users or **queues**. Round-robin requires Omni-Channel (Least Active / Most Available with agent capacity), a Flow, an auto-number + `MOD()` formula in rule criteria, or AppExchange apps ([assignment rules](https://help.salesforce.com/s/articleView?id=sf.customize_leadrules.htm&type=5); [Omni-Channel routing](https://help.salesforce.com/s/articleView?id=sf.omnichannel_routing_configurations.htm&type=5)).

| Dimension | ZO | OD | HS | LSQ DE | SF | FS |
|---|---|---|---|---|---|---|
| Rule ordering | Ordered entries | Team/member domains | Workflow enrollment | Priority, first match | Ordered entries | Priority |
| Method | Rotation / condition / Zia | Weighted random + quota RR | RR / load balanced / random | RR / weighted RR / load balanced | Queue + Omni-Channel | RR |
| Availability | Online status, shift | ❌ | Seat eligibility | Check-in, workday, holiday, leave | Presence (Omni) | ❌ |
| Capacity / quota | ❌ | Daily quota from 30-day capacity | Load balanced | Per hour/day/week/month quotas | Agent capacity | ❌ |
| Unavailable target | Default user | Skipped (quota 0) | Unassigned | Skipped, rejoins later | Queue holds | ? |
| SLA reassignment | ❌ | ❌ | ❌ | ✅ up to N attempts | ❌ (cases: escalation rules) | ❌ |
| Assignment log / dashboard | ? | ? | ? | ✅ logs, fallback reasons, dashboard | ? | ? |

**Design lesson [REC].** Build a native routing engine modelled on LeadSquared's structure with Odoo's quota arithmetic: ordered rules → candidate pool → availability filter (working hours, holidays, leave, presence) → capacity filter (rolling quota) → method (round-robin pointer persisted per rule, weighted interleave, or least-loaded) → fallback → SLA timer that re-enters routing on breach. Persist the round-robin pointer in the database (row-locked) rather than in memory, log every decision with a reason code, and never let a quota rounding rule silently starve a user (use fractional accrual rather than HALF-UP rounding).

### 4.2 Workflow engines: execution order, limits, retries and failure handling

**Zoho's pipeline is the clearest public specification [VOD].** On record save Zoho runs automation in a fixed global sequence: **Assignment rules → Review process → Scoring rules → Workflow rules → Approval process → Blueprint → Scoring rules (again) → CommandCenter**. Within a workflow rule, field updates run first, then tags, then emails, then tasks, while Slack/Cliq, webhooks, functions, custom actions and create-record run in parallel and Convert runs last. Rules in a module run in chronological order and can be reordered. Loop guards stop a self-retriggering rule after 2 runs and a cross-rule loop after 3 executions. Scheduled actions use offsets in minutes/hours/days from the trigger in the org time zone; if the computed time has passed they run immediately; if the record stops matching criteria they are deleted (and rescheduled if it matches again); if the timing date field changes they are rescheduled; deleting the record removes them; they never run for converted leads. Date-based triggers are processed at 5,000 records per 10 minutes with the remainder carried over ([Zoho workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)). A downgrade disables rules, which must then be re-enabled manually. **Not documented:** per-execution logs and webhook retry semantics. **[INF]** The deterministic ordering suggests one synchronous pipeline per save followed by async queues; the 10-minute window suggests a batch sweeper.

**Salesforce's order of execution is the industry reference [DNR].** The save procedure is: load and overwrite → system validation → **before-save flows** → before triggers → system + custom validation → duplicate rules → save without commit → after triggers → assignment, auto-response and legacy workflow rules (field updates re-fire update triggers once) → escalation rules → **after-save flows** → entitlement rules → roll-up summaries and cross-object updates on the parent (re-running the parent's save) → criteria-based sharing evaluation → **commit** → post-commit work (emails, async Apex, publish-after-commit platform events) ([order of execution](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_triggers_order_of_execution.htm)). The whole transaction runs under governor limits: 100 SOQL sync / 200 async, 50,000 rows, 150 DML statements, 10,000 DML rows, 10,000 ms CPU sync, 6 MB heap, 100 callouts, 50 Queueable jobs per transaction and 250,000 async executions per 24 h ([Apex limits](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_gov_limits.htm)). Unhandled failures roll back the transaction and email the admin; fault paths catch element failures; the Paused and Failed Flow Interviews page allows resume; Outbound Messages retry for 24 hours with exponential backoff; platform-event triggers can throw a retryable exception up to 9 times. Bulk operations default to **partial save** ([architect multitenant](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)).

**HubSpot documents retries precisely [VOD].** Workflow webhook and custom-code actions retry **for up to 3 days starting 1 minute after failure, with growing intervals capped at 8 hours**; 4xx responses are not retried except 429, which honours `Retry-After`; an optional action-level rate limit throttles the action and downstream steps; custom code runs on Node 24 with a 20-second limit and 128 MB ([webhooks in workflows](https://knowledge.hubspot.com/workflows/how-do-i-use-webhooks-with-hubspot-workflows); [custom code](https://developers.hubspot.com/docs/api/workflows/custom-code-actions)). App webhooks retry 10 times over 24 hours with a 5-second timeout and may arrive duplicated or out of order, so consumers must dedupe on `eventId` ([webhooks guide](https://developers.hubspot.com/docs/api-reference/latest/webhooks/guide)).

**Odoo is the cautionary example [VSC].** `base.automation` evaluates `filter_pre_domain` (before update) and `filter_domain` (after), optionally restricted to `trigger_field_ids`, then executes server actions. Time-based rules are processed by `_check()`, which selects records where `last_run <= record_date + delta < now` and then writes `last_run = now`. The cron interval is:

```text
interval_minutes = min(max(1, smallest_delay_minutes // 10), 240)   if any delay else 240
```

so a rule with a 1-day delay is checked every 144 minutes, and the UI warns that a rule "can be triggered up to N minutes after its schedule". Each record's processing is wrapped in `try/except`, logged with a traceback and **skipped with no retry queue**; incoming webhooks at `/web/hook/<uuid>` can optionally log calls to `ir.logging` ([base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py)).

**LeadSquared builds guardrails into the canvas [VOD].** Hard limits: 50 cards per automation; an automation auto-terminates after 50 triggers for one lead in a day; combined waits per path ≤400 days; bulk triggers capped (10,000 lead creates/updates, 25,000 list adds); workflow history kept 10 days. Webhook and Lapp cards time out at 30 seconds and retry 0–3 times 5 minutes apart. The **Automation Failure Report** lists failed cards with reasons and supports retry of one or all; an entity-level run view colours paths green, dotted or red; up to 20 users are emailed on the first failure per automation per day; owner changes made by the Distribute card do not fire the Lead Update trigger, a built-in loop guard ([automation home](https://help.leadsquared.com/automation-home/); [triggers](https://help.leadsquared.com/triggers-lead-automation/); [failure report](https://help.leadsquared.com/automation-failure-report/)).

**Freshsales prevents loops structurally [VOD].** Workflows triggered together run in list order, and "the chain stops at the bottom of the list, so the last workflow cannot re-trigger the first"; each workflow has at most 10 conditions and 5 actions ([Freshsales workflows](https://crmsupport.freshworks.com/support/solutions/articles/50000002143-how-to-configure-a-workflow-)).

| Reliability property | ZO | OD | HS | LSQ | SF | FS |
|---|---|---|---|---|---|---|
| Published execution order | ✅ global + intra-rule | ◐ per rule | ? | ◐ canvas order | ✅ 16-step order | ✅ list order |
| Loop guard | 2 self / 3 cross-rule | ? | ? | 50/lead/day; distribute doesn't re-trigger | re-fire once rules | chain stops at list end |
| Delay precision | minutes ("a few minutes" late) | 1–240 min polling | ? | Wait cards | scheduled paths | daily/weekly/monthly |
| Retry policy | ? | none | 3 days, ≤8 h, 429-aware | 0–3 × 5 min, 30 s timeout | OM 24 h; event retries ≤9 | ? |
| Failure visibility | audit of config changes | server log | ? | Failure Report + retry | Failed Interviews + email | ? |
| Versioning | CommandCenter 5 versions | ? | ? | audit report version history | Flow versions [DNR] | clone running sequence |

**Design lesson [REC].** Combine Salesforce's documented order with Zoho's loop limits and scheduled-action re-evaluation, HubSpot's retry policy and LeadSquared's failure report. Part 10 turns this into a concrete engine.

### 4.3 WhatsApp integration mechanics

**The Meta platform layer.** All six vendors sit on Meta's **WhatsApp Business Platform Cloud API**, because the On-Premises API was sunset on 23 Oct 2025 [VOD] ([On-Prem sunset](https://developers.facebook.com/docs/whatsapp/on-premises/sunset)). Messages are sent with `POST /{phone-number-id}/messages`; templates are managed via `/{waba-id}/message_templates`; webhooks arrive on the `whatsapp_business_account` object with a `messages` field carrying inbound messages and `statuses` (sent/delivered/read/failed) [DNR] ([Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api)). Webhooks use a GET verification handshake (`hub.mode`, `hub.verify_token`, `hub.challenge`), POST bodies signed with `X-Hub-Signature-256` (HMAC-SHA256 with the app secret), retries for up to 36 hours and no ordering guarantee [DNR] ([Graph webhooks](https://developers.facebook.com/docs/graph-api/webhooks/getting-started)). Free-form messages are allowed only within 24 hours of the customer's last message; outside it only approved templates (Marketing, Utility, Authentication, which Meta can re-categorise) may be sent, and business-initiated messages need opt-in. Messaging limits are now set per **business portfolio** (2,000 / 10,000 / 100,000 / unlimited unique users per rolling 24 h) [VOD] ([messaging limits](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits)).

**How each vendor connects tenants**

| Vendor | Onboarding model | Templates | Bulk | Inbox / bots | Constraints |
|---|---|---|---|---|---|
| Zoho | Setup > Channels > Business Messaging; Meta Business Manager, verified business, unused number | Supported | ❌ | ❌ bots | Also in Android app |
| Odoo | Admin pastes App ID, Phone Number ID, WABA ID, permanent system-user token, app secret; Odoo generates callback URL + verify token | Meta-approved, `{{n}}` mapped to fields, buttons | via marketing [INF] | Discuss chat opens on reply within 15 days | Enterprise only; public callback required |
| HubSpot | Embedded "coexistence": number used in WhatsApp Business App and HubSpot | 1,000 template messages/month | limited by cap | Conversations inbox | Pro+; no history sync; up to 25 numbers |
| LeadSquared | Marketplace connector; choose 1 of 18 providers (Cloud API uses permanent token with `whatsapp_business_messaging` + `whatsapp_business_management`); webhooks auto-registered | Approved at provider + Meta (24–48 h), mapped to mail-merge | ✅ WhatsApp Bulk + automation | Converse inbox; chatbot (Kaleyra/Gupshup native) | Limits changed only by support; groups unsupported |
| Salesforce | Embedded signup inside Salesforce; externally created WABAs cannot be used; 1 WABA per channel | Messaging templates [DNR] | Marketing Cloud has a separate setup | Service Console, Agentforce | Messaging add-on |
| Freshsales | Admin > Channels > WhatsApp, Facebook login, SMS/voice verification | Managed in Meta WhatsApp Manager | Journeys campaigns | Freshchat inbox, bot catalogue | 250 conversations/24 h until verified |

Sources: [Zoho](https://help.zoho.com/portal/en/kb/crm/connect-with-customers/business-messaging/articles/business-messaging-using-whatsapp-for-business-integration-with-zoho-crm), [Odoo](https://www.odoo.com/documentation/19.0/applications/productivity/whatsapp.html), [HubSpot](https://knowledge.hubspot.com/inbox/connect-whatsapp-to-the-conversations-inbox), [LeadSquared](https://help.leadsquared.com/leadsquared-whatsapp-integration-with-whatsapp-cloud-api/), [Salesforce](https://trailhead.salesforce.com/content/learn/modules/whatsapp-for-service-cloud/get-started-with-whatsapp), [Freshsales](https://crmsupport.freshworks.com/support/solutions/articles/50000004446-integrating-your-whatsapp-business-account).

**What a multi-tenant CRM must do [INF → REC].** The Salesforce and Freshsales embedded flows reflect Meta's **Tech Provider + Embedded Signup** model: Embedded Signup "creates the required WhatsApp assets for clients who finish the flow and authorizes your app to use them", and Tech Providers exchange the returned code for business integration system-user tokens ([solution providers](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/overview/)). The practical design: one shared webhook endpoint; signature check on raw bytes; fan-out by `phone_number_id` to tenant; idempotency on `messages[].id` and `statuses[].id`; per-tenant encrypted tokens; every inbound and outbound message posted as an activity on the lead timeline (LeadSquared's pattern); and an adapter interface so a tenant can choose Meta direct or a BSP. Your repository already implements a durable inbox with HMAC verification for WhatsApp (Part 7).

### 4.4 Pipeline, stage history and forecasting

**The canonical model is Salesforce's [DNR].** Each stage value carries `IsClosed`, `IsWon`, `DefaultProbability` and `ForecastCategoryName` (Pipeline / Best Case / Commit / Closed / Omitted); users may override probability unless locked; **Sales Processes** expose stage subsets per record type; `OpportunityHistory` automatically records changes to stage, amount, probability, close date and forecast category, and Stage Duration and Age are reportable; Collaborative Forecasts roll opportunity data by measure (revenue, quantity, splits, product families, schedules, custom currency fields) up the role or territory hierarchy, with owner and manager adjustments and quotas, materialised into `ForecastingItem`/`ForecastingFact` rather than computed live ([stages](https://help.salesforce.com/s/articleView?id=sf.customize_oppstages.htm&type=5); [opportunity history](https://help.salesforce.com/s/articleView?id=sf.reports_opportunity_history.htm&type=5); [Collaborative Forecasts](https://help.salesforce.com/s/articleView?id=sf.forecasts3_intro.htm&type=5)).

**HubSpot uses the same layering more simply [VOD].** Stage probability drives weighted amounts; forecast categories (Not forecasted, Pipeline, Best case, Commit, Closed won) are mapped from stages and the mapping can be automated; reps override per deal; periods are monthly or quarterly; a submission indicator flags stale forecasts after 8 days by default ([forecast tool](https://knowledge.hubspot.com/forecast/set-up-the-forecast-tool)). Stages can carry required properties that block the move ([pipelines](https://knowledge.hubspot.com/object-settings/set-up-and-customize-pipelines)).

**Odoo computes value at the row [VSC].** `prorated_revenue = round(expected_revenue × probability / 100, 2)`; `recurring_revenue_monthly = recurring_revenue / recurring_plan.number_of_months`; `date_last_stage_update`, `day_open` and `day_close` are stored computed fields; `stage_id` and `probability` are tracked fields whose old and new values land in the chatter (via `mail.tracking.value` [INF]), which doubles as stage history; won sets probability to 100; lost archives the record and stores `lost_reason_id` ([crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)).

**Zoho enforces process, Freshsales flags decay [VOD].** Zoho Blueprint gates transitions with During-phase mandatory fields and runs SLA escalations per state ([Design Blueprint](https://help.zoho.com/portal/en/kb/crm/process-management/blueprint/articles/design-a-blueprint)). Freshsales flags "rotten deals" when a deal exceeds a configured age and offers up to 5 forecast categories ([Freshsales forecasting](https://crmsupport.freshworks.com/support/solutions/articles/50000002881-how-to-predict-revenue-from-your-team-)).

**Design lesson [REC].** Store stages as rows with `probability`, `forecast_category`, `is_won`, `is_closed`, `required_fields jsonb` and `rotting_days`; write an append-only `deal_stage_history` row on every stage change (from, to, changed_by, changed_at, amount and probability at that moment); compute weighted value in queries; materialise forecast snapshots per period in a rollup table; and let reps override category per deal with an audit trail.

### 4.5 Lead scoring: transparent Bayes versus point rules

**Odoo predictive lead scoring (naive Bayes) [VSC].** Frequencies are stored in `crm.lead.scoring.frequency(variable, value, won_count, lost_count, team_id)`. The variables are always `stage_id` and `team_id` plus admin-selected safe fields (State, Country, Phone Quality, Email Quality, Source, Language, Tags) from `crm.pls_fields`, considering leads created since `crm.pls_start_date` ([lead scoring docs](https://www.odoo.com/documentation/19.0/applications/sales/crm/track_leads/lead_scoring.html)). The probability is:

```text
For lead L in team T (or the aggregate bucket if T is unknown):
  s_won  = P(won  | T) × Π_fields P(value_f | won,  T)
  s_lost = P(lost | T) × Π_fields P(value_f | lost, T)
  probability = clamp(round(100 × s_won / (s_won + s_lost), 2), 0.01, 99.99)
Rules:
  - fields whose won+lost totals are 0 are skipped
  - tag values with fewer than 50 observations are ignored
  - counts start at +0.1 and never drop below 0.1 (Laplace-like smoothing)
  - a WON lead increments ALL stages; a LOST lead increments stages with sequence <= its stage
  - won stage => 100; manual edits freeze auto-updates until restored; 100% cannot be set manually
```

Frequencies update live on won/lost/restore, and a cron truncates and rebuilds the table and rescores open leads in batches of 50,000 (writes in chunks of 5,000), overwriting only leads whose probability still equals the automated value ([crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)). The stage-counting rule is the clever part: a lost lead counts as having passed every earlier stage, so the model learns how far deals typically get.

**Rule-based scoring elsewhere [VOD].** HubSpot builds fit, engagement or combined scores from score groups of property rules and event rules, each adding or subtracting points, with group and total caps, High/Medium/Low labels, an A1–C3 fit × engagement matrix and engagement decay every 1, 3, 6 or 12 months ([HubSpot lead scoring](https://knowledge.hubspot.com/scoring/understand-the-lead-scoring-tool)). LeadSquared keeps three scores: a lifetime Lead Score (sum of activity points), an Engagement Score over a window up to 366 days recomputed about hourly, and a 0–10 Lead Quality Score from weighted attribute rules; imported leads can take up to 4 hours to score ([engagement scoring](https://help.leadsquared.com/lead-engagement-scoring/); [quality criteria](https://help.leadsquared.com/lead-quality-criteria/)). Zoho scoring rules can trigger workflows on score increase or decrease ([Zoho workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)).

**ML scoring elsewhere.** Salesforce Einstein Lead Scoring outputs 1–99 with top factors, building an org-specific model when there is enough history and falling back to a global model otherwise [DNR] ([Einstein Lead Scoring](https://help.salesforce.com/s/articleView?id=sf.einstein_sales_els_requirements.htm&type=5)). HubSpot AI scores need at least 50 contacts with 25 converted [VOD]. Zia scores recalculate when inputs change [VOD].

**Design lesson [REC].** Phase 1: HubSpot-style rule scoring (fit + engagement, caps, decay) computed incrementally from outbox events. Phase 2: Odoo-style naive Bayes per tenant and pipeline, which needs only two SQL aggregates and no ML infrastructure, exposed with "top contributing factors" computed from per-field likelihood ratios. Phase 3: gradient-boosted models only for tenants with enough data.

### 4.6 Deduplication and merge

| Vendor | Detection | Merge limits | Undo | What moves |
|---|---|---|---|---|
| Zoho [VOD] | Unique fields (optionally also against converted leads); per-module De-duplicate tool on chosen fields; conversion check order (unique Contact → unique Account → email → account name → contact name) | Admin-configured | ? | Conflicts resolved manually; merge API costs 50 credits |
| Odoo [VSC] | Email domain, same commercial entity, or exact `phone_sanitized`; returns nothing above 21 hits | ≤5 records unless superuser | — | Messages, attachments, calendar events; followers active in the last 30 days |
| HubSpot [VOD] | Auto-dedupe on email/domain; Manage Duplicates tool daily and on create with a "duplicate model" similarity score; 2 custom rules × 9 properties | 10,000 pairs individually; bulk 30k/100k on Data Hub | **Cannot be undone**; rejected pairs reversible for 14 days | Custom merge rules: 5 ordered criteria + 20 overrides |
| LeadSquared [VOD] | Up to 3 unique fields with phone normalisation; duplicate-leads report; opportunity dedupe rules per type | ≤20 manually; automation merge after "If Lead Exists" | **Irreversible** | Opportunities, activities, tasks, notes to master |
| Salesforce [DNR] | Matching rules with Exact or fuzzy methods (Jaro-Winkler, Metaphone 3, Name Variant, Initials, Acronym, Kullback-Leibler, Edit distance, address distance), thresholds and AND/OR; **match keys** computed on save narrow candidates; duplicate rules Allow/Alert/Block | ≤3 records | Losers to Recycle Bin (15 days) | Child records re-parented |
| Freshsales [VOD] | Freddy flags on last name, name, company, email | Bulk dedup | **Permanent** | Deals only if same account; subscription status follows primary |

Sources: [Zoho duplicates](https://help.zoho.com/portal/en/kb/crm/manage-crm-data/duplication-management/articles/check-duplicate-records), [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py), [HubSpot manage duplicates](https://knowledge.hubspot.com/records/manage-duplicate-records), [LeadSquared merge](https://help.leadsquared.com/how-to-merge-leads-in-your-leadsquared-account/), [Salesforce matching](https://help.salesforce.com/s/articleView?id=sf.matching_rules_matching_methods.htm&type=5), [Freshsales merge](https://crmsupport.freshworks.com/support/solutions/articles/50000002374-how-to-merge-contacts-).

**Design lesson [REC].** Normalise on write (E.164 phone via libphonenumber, lower-cased email, registrable domain) into indexed `*_normalized` columns; enforce optional per-tenant uniqueness with partial unique indexes; compute a blocking "match key" (Salesforce's idea) for fuzzy candidates and score with `pg_trgm` similarity; make merges **reversible** by snapshotting losers into a `merge_journal` for 30 days. That last point is a differentiator, since HubSpot, LeadSquared and Freshsales merges are permanent.

### 4.7 Reporting engines and their guardrails

Salesforce report types define a primary object plus up to three related levels with "with" or "with or without" joins, four formats (tabular, summary, matrix, joined up to 5 blocks), a 2,000-row on-screen cap, up to 3 cross filters and historical trend reporting limited to 3 months plus the current month [DNR] ([report types](https://help.salesforce.com/s/articleView?id=sf.reports_defining_report_types.htm&type=5); [historical trending](https://help.salesforce.com/s/articleView?id=sf.reports_historical_concepts.htm&type=5)). **[INF]** These caps are deliberate multi-tenant query governors. Odoo instead exposes generic pivot/graph/cohort views on any model, with security record rules applied automatically [VOD]. LeadSquared's SIERA allows joins and unions with an expression builder but caps 20 columns, 3 row groupings and 52 pivot columns [VOD] ([SIERA builder](https://help.leadsquared.com/siera-report-builder/)). HubSpot meters heavy analytics: custom reports query up to 10M (Pro) or 100M (Ent) events, and data-studio dataset use costs 25–200 credits by source size [VOD] ([catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog)). **Design lesson [REC]:** expose a report builder over a fixed catalogue of "report types" (object + allowed joins), enforce row, join-depth and timeout governors per plan, and serve dashboards from rollup tables (Part 7).

### 4.8 Salesforce's multitenant metadata architecture and sharing model

**Metadata kernel [VOD].** Creating an object "does not create a database table or compile code"; all tenants share one database with **a single schema**. The Universal Data Dictionary holds `MT_Objects` (ObjID, OrgID, ObjName) and `MT_Fields` (FieldID, OrgID, ObjID, FieldName, datatype, IsIndexed, **FieldNum** = flex slot). Records live in one generic table, `MT_Data`, with GUID, OrgID, ObjID, Name, **Value0…ValueN** variable-length string "flex columns" in canonical format, four audit columns and IsDeleted; fields of the same object cannot share a slot, but one slot can serve fields of different objects; long text goes to `MT_Clob` (131,072 characters). Typed pivot tables maintained **synchronously** provide indexing and integrity: `MT_Indexes` (typed StringValue/NumValue/DateValue), `MT_Unique_Indexes`, `MT_Fallback_Indexes`, `MT_Name_Denorm` and `MT_Relationships`. Everything is physically **partitioned by OrgID** with partition pruning; a multitenant-aware optimizer keeps statistics at tenant, group and user level; search is a separate engine with a separate index per org; type changes use a new slot plus a bulk copy ([architect: platform multitenant architecture](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)). The often-quoted figure of **500 flex columns** comes from the 2008 whitepaper and is **not verified** here.

**Sharing model [VOD/DNR].** Effective access is "the union of OWD, role hierarchy, sharing rules, teams, territories, manual shares, and Apex shares, then filtered by any restriction rules" ([sharing architecture](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)). Internally there are three table families: object record tables; object **share tables** (`AccountShare`, `<Custom>__Share` with ParentId, UserOrGroupId, AccessLevel and **RowCause** such as Owner, Manual, Rule, Team, Territory, ImplicitChild); and **group maintenance tables** (`Groups`, `Members`, `GroupBlowout`, `CustomShare`) holding precomputed, flattened membership. Shares are written **to groups, not individual users**, so one share row covers every member; the optimizer runs pre-queries against these tables and picks a plan from user visibility × filter selectivity ([record access under the hood](https://developer.salesforce.com/docs/platform/salesforce-record-access-under-the-hood/guide/uth-arch.html)). Recalculation runs on role, territory, group, rule, team and owner changes, which is why changing OWD is slow at volume and why Salesforce warns about **ownership skew** (keep owners near 10,000 records) and **data skew** (degradation around 1:10,000 parent to child). Limits include 5,000 roles, 300 owner-based and 50 criteria-based sharing rules per object, and 2–5 restriction rules per object.

**Lessons for a PostgreSQL CRM [INF → REC].** At SMB and mid-market scale you do not need `MT_Data`: `jsonb` custom fields plus field definitions and per-tenant expression indexes give the same "no DDL per tenant" property with far less machinery (Part 8). What you should copy is the **sharing design**: precompute a role-closure table and team membership, write share rows to principals (role, team, group) with a reason code, evaluate access as a SQL `EXISTS` predicate, and do the expensive work on membership change rather than on every query.

---

## Part 5. Feature prioritisation

Everything in this part is **[REC]**, grounded in the competitive evidence of Parts 2–4. Complexity is **L** (days to two weeks for one developer), **M** (two to six weeks) or **H** (more than six weeks or significant external dependencies such as Meta/Google verification). Priority **P0** = must ship for first paying tenant, **P1** = within two releases after MVP, **P2** = when a segment demands it, **P3** = opportunistic. The target segment assumed is Indian and emerging-market SMB to mid-market teams that sell over WhatsApp and phone, which is where the competitive gaps in Part 3 are widest.

### Category 1: MVP (must-have to sell)

| Feature | Why important | Business problem solved | Essential / optional | Complexity | Priority | Dependencies |
|---|---|---|---|---|---|---|
| Tenant signup, org settings, invites | Every competitor starts with self-serve onboarding (HubSpot free, Zoho Free 3 users) | Lets a business start without sales contact | Essential | M | P0 | Fail-closed tenancy + RLS |
| Authentication (JWT + rotating refresh, MFA-ready) | Baseline security; already present in repo | Secure access for desktop and web | Essential | L (exists) | P0 | — |
| Roles and permissions with Own / Team / All scopes | HubSpot's View/Edit/Delete scoped model is the simplest credible design | Reps see their own leads; managers see the team | Essential | M | P0 | Users, teams |
| Leads (CRUD, source, status, owner, tags) | Core object everywhere | Single list of prospects | Essential | L | P0 | Tenancy |
| Lead capture: hosted/embeddable web form, CSV import with mapping, REST API | Web forms are Free-tier at Zoho/HubSpot; LeadSquared imports 25,000 rows by default | Stops leads leaking from spreadsheets and websites | Essential | M | P0 | Leads, dedupe |
| Duplicate prevention on email/phone (normalised) | LeadSquared makes Email/Phone/Mobile unique by default; HubSpot dedupes on email | Prevents two reps calling the same person | Essential | M | P0 | Normalisation columns |
| Round-robin assignment with default fallback | Native in Zoho/Odoo/Freshsales; Salesforce lacks a toggle | Fair, instant lead distribution | Essential | M | P0 | Users, teams |
| Contacts and accounts with associations | All six model people and organisations | B2B and B2C account context | Essential | M | P0 | Leads |
| Lead conversion (lead → contact + account + deal) with mapping | Zoho/Salesforce mapping tables | Clean hand-off from prospecting to selling | Essential | M | P0 | Contacts, deals |
| Deals with multiple pipelines, stages, probability, Kanban | Multiple pipelines are Starter-tier at HubSpot and Standard at Zoho | Visual pipeline management | Essential | M | P0 | Pipelines, stages |
| Stage history (append-only) | Salesforce `OpportunityHistory`; needed for every funnel report | Conversion and velocity reporting | Essential | L | P0 | Deals |
| Tasks, calls, meetings, notes, reminders, unified timeline | Universal | Follow-up discipline | Essential | M | P0 | Notifications |
| Email send with templates and logging (ESP/SMTP) | All competitors | Outreach from the CRM | Essential | M | P0 | Integrations (ESP) |
| WhatsApp one-to-one: Cloud API, templates, inbound inbox, timeline logging | Gated or add-on at every competitor (Part 3.6) | WhatsApp-first selling in India | Essential (segment) | H | P0 | Webhook inbox (exists), Meta Tech Provider |
| Basic workflow automation (record triggers, conditions, assign/task/email/WhatsApp/field update/notify) | Free-tier at Zoho; Starter at HubSpot | Removes manual follow-up work | Essential | H | P0 | Outbox, job runner |
| In-app real-time notifications (SignalR) | Already in repo | Instant awareness of new leads | Essential | L (exists) | P0 | — |
| Basic dashboards (leads by source/status, pipeline value, tasks due, rep activity) | Standard reports on every Free tier | Managers can see the business | Essential | M | P0 | Stage history |
| Global search (name, email, phone) | Universal | Find records fast | Essential | M | P0 | FTS + trigram indexes |
| Basic audit log (who changed what) | Zoho/LeadSquared include it | Accountability and support | Essential | M | P0 | EF interceptor |
| CSV/Excel export with permission check | Universal (ClosedXML already in repo) | Data portability | Essential | L | P0 | Permissions |

### Category 2: Important (next after MVP)

| Feature | Why important | Business problem solved | Essential / optional | Complexity | Priority | Dependencies |
|---|---|---|---|---|---|---|
| Custom fields (jsonb + field definitions) | Every competitor; Zoho Free has none, which is a gap | Tenants model their own data | Essential | H | P1 | Metadata service, forms renderer |
| Saved views and filters (filter DSL) | Smart Views (LeadSquared), list views (Salesforce) | Personal work queues | Essential | M | P1 | Custom fields |
| Rule-based lead scoring (fit + engagement, decay) | HubSpot Pro+, LeadSquared base | Prioritise hot leads | Essential | M | P1 | Outbox events |
| Availability- and capacity-aware routing with SLA reassignment | Paid at LeadSquared; partial elsewhere | First-response speed | Essential (differentiator) | H | P1 | Working hours, presence, timers |
| Workflow delays, durable timers, retries, run log, failure report | Missing at Odoo/Freshsales; strong at LeadSquared/HubSpot | Trustworthy automation | Essential | H | P1 | Workflow engine v1 |
| Two-way email sync (Microsoft Graph, IMAP; Gmail send-only first) | All competitors | Complete communication history | Essential | H | P1 | OAuth, Gmail CASA decision |
| Calendar sync (Google, Microsoft) | HubSpot/Freshsales native | Meetings in one place | Optional | M | P1 | OAuth |
| Click-to-call telephony (Exotel/Knowlarity/Ozonetel, Twilio intl.) with call logs and recordings | LeadSquared/Odoo/HubSpot | Telecalling teams | Essential (India) | M | P1 | Provider adapters |
| SMS with India DLT templates (MSG91/Exotel/Gupshup, BYO credentials) | Zoho lacks native SMS; LeadSquared ~31 connectors | OTP-less reminders, alerts | Essential (India) | M | P1 | Template registry |
| Facebook/Instagram Lead Ads (store `leadgen_id`) | LeadSquared paid; HubSpot/Zoho drop the Lead ID | Paid-ad lead capture with closed loop | Essential | M | P1 | Meta App Review |
| Google Ads lead form webhook | LeadSquared connector | Paid-search leads | Optional | L | P1 | Public webhook gateway |
| Outbound webhooks + public API keys | Paywalled at HubSpot (Data Hub) | Integrate anything | Essential | M | P1 | Webhook worker, SSRF guard |
| Products, price lists and quotations (PDF) | Zoho P+, Odoo native | Close deals with quotes | Optional | M | P1 | Deals, documents |
| Report builder (report types, grouping, charts, schedule) | Rationed at LeadSquared/HubSpot | Self-serve analytics | Essential | H | P1 | Rollups, read replica |
| Bulk actions (owner change, update, delete, add to list) | Universal | Admin efficiency | Essential | M | P1 | Jobs |
| Merge with 30-day undo | Merges are permanent at HubSpot/LeadSquared/Freshsales | Safe data cleanup | Optional (differentiator) | M | P1 | Merge journal |
| Sequences / cadences (email + WhatsApp + task steps, exit on reply) | HubSpot/Freshsales Pro | Consistent follow-up | Optional | H | P1 | Workflow timers |

### Category 3: Advanced

| Feature | Why important | Business problem solved | Essential / optional | Complexity | Priority | Dependencies |
|---|---|---|---|---|---|---|
| Stage gating (required fields, checklists per transition) | Zoho Blueprint, HubSpot required stage properties | Process compliance | Optional | M | P2 | Pipelines, custom fields |
| Approvals (multi-level, approve/reject/return) | Zoho E+, Salesforce, LeadSquared connector | Discount and deal governance | Optional | H | P2 | Workflow engine |
| Forecasting with categories and rep override | HubSpot Pro+, Salesforce, Freshsales Ent | Revenue predictability | Optional | H | P2 | Stage history, rollups |
| Campaigns, UTM capture, attribution reports | Salesforce Campaign Influence, LeadSquared UTM mapping | Marketing ROI | Optional | M | P2 | Forms, ads integrations |
| WhatsApp bulk broadcasts with opt-in/opt-out and cost meter | Zoho excludes bulk; HubSpot caps 1,000/month | Promotions and reminders at scale | Optional (differentiator) | H | P2 | Templates, Marketing Messages API |
| Unified inbox (WhatsApp, email, SMS, Instagram DM) | HubSpot inbox, LeadSquared Converse | One place to reply | Optional | H | P2 | Channels |
| Chatbot builder (WhatsApp/web, menu-driven) | LeadSquared Chatbot, Zoho excludes bots | 24×7 lead capture | Optional | H | P2 | Inbox, workflows |
| Tickets with SLA policies | Separate products at all competitors | Post-sale support in one tool | Optional | H | P2 | Workflow timers, business hours |
| Customer portal | Zoho P+, LeadSquared Portals | Self-service, applications | Optional | H | P3 | Tickets, documents |
| Custom objects | Salesforce/Zoho/HubSpot Ent | Vertical data models | Optional | H | P2 | Custom fields engine |
| Sharing rules and manual shares (record_shares) | Salesforce, Zoho E+ | Cross-team collaboration | Optional | H | P2 | RBAC, role closure |
| Field-level security | Salesforce/Zoho/LeadSquared templates | Hide sensitive fields | Optional | M | P2 | Field definitions |
| Zapier / Make / n8n connectors | Long-tail coverage | Integrations without code | Optional | M | P2 | Public API + webhooks |
| Accounting sync (Zoho Books, Tally agent, Xero/QBO later) | Odoo integrated; Tally has no cloud API | Quote-to-invoice | Optional | H | P2 | Products/quotes |
| Payment links (Razorpay, Stripe) | LeadSquared payment fields, HubSpot Revenue Hub | Collect advances in-chat | Optional | M | P2 | Quotes, webhooks |
| Meeting booking links with round-robin | HubSpot free one-on-one | Fewer back-and-forth messages | Optional | M | P2 | Calendar sync |
| Field sales: check-in/out, geotagged activities, offline tasks | LeadSquared strength | Field-force accountability | Optional (vertical) | H | P3 | Mobile app |

### Category 4: Enterprise

| Feature | Why important | Business problem solved | Essential / optional | Complexity | Priority | Dependencies |
|---|---|---|---|---|---|---|
| SSO (SAML/OIDC), SCIM provisioning | Salesforce, LeadSquared (ADFS/Azure/Okta) | Enterprise identity governance | Essential for enterprise | H | P2 | OpenIddict/Keycloak |
| IP allowlist, session policies, enforced MFA | LeadSquared, Salesforce | Security compliance | Essential for enterprise | M | P2 | Auth |
| Dedicated database / regional stamp tier | Microsoft endorses hybrid tiering | Residency, isolation, per-tenant restore | Optional | H | P3 | Tenant catalog, provisioning |
| Field encryption with tenant keys (BYOK) | LeadSquared BYOK via KMS, Zoho E+ | Regulated data (BFSI/health) | Optional | H | P3 | KMS |
| Long-retention field history / audit export | Salesforce Field Audit Trail (10 years) | Compliance audits | Optional | M | P2 | Partitioned audit |
| Territory management + hierarchical forecasting | Salesforce ETM, Zoho E+ | Large sales orgs | Optional | H | P3 | Sharing, forecasting |
| Sandbox with config deploy | Zoho E+, LeadSquared Sandbox v2 (Safe Mode) | Safe change management | Optional | H | P3 | Metadata export/import |
| Plan quotas and API rate tiers (edition_limits) | Every vendor meters | Monetisation and fairness | Essential | M | P1 | Billing |
| Multi-currency with dated rates | Salesforce ACM, Zoho S+ | Cross-border deals | Optional | M | P2 | Deals |
| Multi-brand / multi-company inside a tenant | Odoo multi-company | Groups with several entities | Optional | H | P3 | Tenancy model |
| White-label mobile/web | LeadSquared add-on | Resellers, franchises | Optional | M | P3 | Theming |

### Category 5: Future AI

| Feature | Why important | Business problem solved | Essential / optional | Complexity | Priority | Dependencies |
|---|---|---|---|---|---|---|
| Record and conversation summaries (lead, deal, WhatsApp thread) | Freshsales, Zoho, Odoo 19 | Faster context switching | Optional | M | P1 | AI gateway, usage ledger |
| Email/WhatsApp reply drafting with tone | All six | Faster, better replies | Optional | M | P1 | AI gateway |
| Predictive lead probability (naive Bayes per tenant) | Odoo open source; Salesforce/Zoho paid | Prioritisation without data science | Optional (differentiator) | M | P2 | Won/lost history |
| Call transcription and summary incl. Hindi and regional languages | LeadSquared Notespark | Coaching and compliance | Optional | H | P2 | Telephony recordings, ASR vendor |
| Deal risk and "gone cold" insights | Freshsales Freddy, Salesforce Pipeline Inspection | Pipeline hygiene | Optional | M | P2 | Stage history, activities |
| Natural-language search and reports | Zoho, Odoo "Ask AI", LeadSquared Lumen | Self-serve analytics | Optional | H | P2 | Report types, permission-aware query layer |
| Copilot that performs actions with confirmation | LeadSquared Lumen (77 actions), Agentforce | Productivity | Optional | H | P3 | Permission-aware tool layer, audit |
| WhatsApp AI agent for lead qualification | Odoo live-chat AI agent, HubSpot Customer Agent | 24×7 qualification | Optional | H | P3 | Chatbot, inbox, AI guardrails |
| Business-card / document OCR into leads | Odoo 19, LeadSquared image-to-text | Event lead capture | Optional | M | P3 | Files |
| Anomaly alerts (lead volume dip, untouched records) | Zoho anomaly detection | Early warning | Optional | M | P3 | Rollups |

---

## Part 6. Product blueprint

All content in this part is **[REC]**. Conventions used in every module table: REST paths are under `/api/v1`, resources are tenant-scoped by the authenticated token (never by a tenant id in the URL), list endpoints use keyset pagination (`?limit=50&cursor=…`) and a JSON filter DSL, writes accept `Idempotency-Key`, updates require `If-Match` with the record `version`, and errors use RFC 9457 ProblemDetails. Permission strings follow `object.action` with a scope suffix where relevant (`lead.read:own|team|all`). Each module maps to one backend module (assembly + Postgres schema) in the modular monolith of Part 7.

### 6.1 Auth and organisation management

| Aspect | Design |
|---|---|
| Submodules | Tenant provisioning; authentication; sessions and devices; organisation settings (locale, currency, fiscal year, business hours, holidays); plan and quota enforcement |
| Features | Self-serve signup with email verification; invite users; JWT access (15 min) + rotating refresh (7 days) with reuse detection; TOTP MFA, later passkeys; SSO (SAML/OIDC) on enterprise plans; per-tenant `edition_limits` checked by services |
| Business rules | A tenant is created with an owner user, default roles, a default pipeline and lead statuses; tenant slug unique globally; suspended tenants are read-only; every request must resolve exactly one tenant or be explicitly platform-scoped |
| Main entities | `tenants`, `tenant_settings`, `tenant_domains`, `plans`, `edition_limits`, `subscriptions`, `refresh_tokens`, `user_sessions`, `sso_configs` |
| Relationships | tenant 1–N users; tenant 1–1 settings; tenant N–1 plan |
| APIs | `POST /auth/signup`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/mfa/verify`, `GET/PATCH /org/settings`, `GET /org/usage` (quota consumption), `POST /org/invites` |
| UI screens | Sign-up wizard, login, MFA challenge, organisation settings, plan and usage page |
| Permissions | `org.manage` (owner/admin); `billing.manage` (owner) |
| Dependencies | None (foundation); fail-closed tenant context and RLS (Part 7) |

### 6.2 Users, roles and teams

| Aspect | Design |
|---|---|
| Submodules | Users; roles (RBAC); role hierarchy; teams; working hours, leave and presence; permission cache |
| Features | Default roles (Owner, Admin, Sales Manager, Sales Rep, Read-only) plus custom roles; per-object permissions with Own/Team/All scopes (HubSpot model) and an "include unassigned" flag; role hierarchy closure for manager visibility; teams for routing and sharing; presence (available/away/offline) for routing |
| Business rules | Owner role cannot be deleted or demoted by others; at least one active owner per tenant; deactivated users keep records but receive no assignments; permission set changes bump `tenants.perm_version` to invalidate caches |
| Main entities | `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `role_ancestors` (closure), `teams`, `team_members`, `user_work_schedules`, `user_leaves`, `user_presence` |
| Relationships | user N–N roles; role tree via closure; team N–N users |
| APIs | `GET/POST /users`, `PATCH /users/{id}`, `POST /users/{id}/deactivate`, `GET/POST /roles`, `PUT /roles/{id}/permissions`, `GET/POST /teams`, `PUT /teams/{id}/members`, `PUT /users/{id}/schedule`, `POST /me/presence` |
| UI screens | User list and detail, role editor (permission matrix with scope dropdowns), role hierarchy tree, teams, my profile and availability |
| Permissions | `user.manage`, `role.manage`, `team.manage` |
| Dependencies | 6.1 |

### 6.3 Leads

| Aspect | Design |
|---|---|
| Submodules | Lead records; capture (forms, import, API, ads, WhatsApp inbound, email-to-lead alias); dedupe; routing engine; scoring; conversion; lead statuses and lost reasons |
| Features | Lead CRUD with standard + custom fields, tags, source/UTM/click-IDs (`gclid`, `fbclid`, `leadgen_id`), consent fields; ordered routing rules with round-robin, weighted, load-balanced methods, availability and capacity filters, SLA reassignment; rule-based score + optional predictive probability; one-click conversion with mapping |
| Business rules | Email and phone normalised on write; duplicates blocked or flagged per tenant setting; routing runs for every channel including manual create unless the creator assigns explicitly (fixes Zoho's import/form/API-only gap); SLA timer starts at assignment and stops at first qualifying response; converted leads become read-only and link to created records; disqualified leads require a reason |
| Main entities | `leads`, `lead_statuses`, `lost_reasons`, `assignment_rules`, `assignment_rule_members`, `assignment_pointers`, `assignment_log`, `lead_scores`, `scoring_rules`, `web_forms`, `form_submissions`, `import_jobs`, `conversion_mappings` |
| Relationships | lead N–1 owner, N–1 team, 0–1 converted contact/account/deal; lead 1–N activities, notes, attachments, messages |
| APIs | `GET/POST /leads`, `GET/PATCH/DELETE /leads/{id}`, `POST /leads/{id}/convert`, `POST /leads/{id}/assign`, `POST /leads/bulk` (owner/status/tags), `POST /leads/import` (returns job id), `GET /leads/duplicates?email=&phone=`, `POST /leads/merge`, `GET/POST /assignment-rules`, `POST /public/forms/{formKey}` (anonymous, rate-limited) |
| UI screens | Lead list (saved views, bulk bar), lead detail (header, highlights, timeline, side panel), lead create quick form, import wizard with field mapping and dedupe options, routing rules editor, form builder with embed code |
| Permissions | `lead.read:own/team/all`, `lead.create`, `lead.update:*`, `lead.delete:*`, `lead.assign`, `lead.import`, `lead.export`, `lead.merge`, `routing.manage` |
| Dependencies | 6.1, 6.2, custom fields (6.17), workflow events (6.9) |

### 6.4 Contacts

| Aspect | Design |
|---|---|
| Submodules | Contacts; contact–account relations with roles; communication preferences and consent; segments |
| Features | Contact CRUD; multiple accounts per contact with role labels and a primary flag (HubSpot/Salesforce model); opt-in/opt-out per channel (email, WhatsApp, SMS) with timestamp and notice version; dynamic segments from the filter DSL |
| Business rules | Unique normalised email per tenant when enabled; WhatsApp/SMS sends blocked when channel opt-out is set; DPDP/GDPR erasure anonymises PII and tombstones audit rows |
| Main entities | `contacts`, `contact_account_relations`, `consents`, `segments`, `segment_members` (for static) |
| Relationships | contact N–N accounts; contact N–N deals (via `deal_contacts` with role); contact 1–N activities |
| APIs | `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}`, `PUT /contacts/{id}/accounts`, `POST /contacts/{id}/consents`, `POST /contacts/{id}/erase`, `GET /contacts/{id}/export` (DSAR), `GET/POST /segments` |
| UI screens | Contact list, contact detail (timeline, deals, accounts, consents), segment builder |
| Permissions | `contact.read:*`, `contact.create`, `contact.update:*`, `contact.delete:*`, `contact.erase` (admin) |
| Dependencies | 6.3 (conversion), 6.8 (consent enforcement) |

### 6.5 Accounts

| Aspect | Design |
|---|---|
| Submodules | Accounts; hierarchy; account teams |
| Features | Account CRUD with domain, industry, size, GSTIN/tax id, billing/shipping addresses; parent/child hierarchy; account team members with access level; roll-up of open deal value and last activity |
| Business rules | Registrable domain normalised; hierarchy depth capped (e.g. 10) and cycles rejected; account hierarchy does not grant access by itself (Salesforce lesson) |
| Main entities | `accounts`, `account_team_members` |
| Relationships | account 1–N child accounts; account N–N contacts; account 1–N deals |
| APIs | `GET/POST /accounts`, `GET/PATCH/DELETE /accounts/{id}`, `GET /accounts/{id}/hierarchy`, `PUT /accounts/{id}/team` |
| UI screens | Account list, account detail (contacts, deals, hierarchy tree, timeline) |
| Permissions | `account.read:*`, `account.create`, `account.update:*`, `account.delete:*` |
| Dependencies | 6.4 |

### 6.6 Deals and pipelines

| Aspect | Design |
|---|---|
| Submodules | Pipelines and stages; deals; stage history; deal contacts and team; forecasting; products on deals |
| Features | Multiple pipelines with ordered stages carrying probability, forecast category, won/closed flags, required fields and rotting days; Kanban with drag-drop and column totals (count, value, weighted value); stage history; lost reasons; deal line items; forecast categories with rep override; rotten-deal flags |
| Business rules | Moving to a stage validates its required fields (HubSpot/Zoho Blueprint model) and returns 422 with the missing list; won/lost requires reason on lost; probability defaults from stage, overridable unless locked; every stage change writes `deal_stage_history` in the same transaction and emits `deal.stage_changed` |
| Main entities | `pipelines`, `pipeline_stages`, `deals`, `deal_stage_history`, `deal_contacts`, `deal_team_members`, `deal_line_items`, `forecast_snapshots` |
| Relationships | pipeline 1–N stages; deal N–1 pipeline/stage/account/owner; deal N–N contacts (role, primary) |
| APIs | `GET/POST /pipelines`, `PUT /pipelines/{id}/stages`, `GET/POST /deals`, `GET/PATCH /deals/{id}`, `POST /deals/{id}/move` (`{stageId, version}`), `POST /deals/{id}/won`, `POST /deals/{id}/lost`, `GET /deals/board?pipelineId=` (per-column paging), `GET /deals/{id}/history`, `GET /forecast?period=` |
| UI screens | Kanban board, deal list, deal detail (stage path bar with guidance, products, contacts, timeline), pipeline settings, forecast view |
| Permissions | `deal.read:*`, `deal.create`, `deal.update:*`, `deal.delete:*`, `pipeline.manage`, `forecast.view:team/all`, `forecast.override` |
| Dependencies | 6.4, 6.5, 6.13 |

### 6.7 Tasks and activities

| Aspect | Design |
|---|---|
| Submodules | Tasks and reminders; calls and meetings; notes and comments with @mentions; activity timeline; calendar sync; activity types |
| Features | Polymorphic activities linked to any record (`related_type`, `related_id`, plus `who` contact/lead); recurring tasks; reminders via SignalR and email; custom activity types with outcomes (Freshsales/LeadSquared); unified timeline merging activities, messages, emails, calls, stage changes and audit events with an "Upcoming" section for scheduled workflow actions (Zoho pattern) |
| Business rules | Overdue tasks surface on dashboards; completing a task can trigger workflows; activity rows are immutable except notes/descriptions (edits audited); timeline queries are partitioned by month |
| Main entities | `tasks`, `activities`, `activity_types`, `notes`, `mentions`, `calendar_connections`, `calendar_event_links` |
| Relationships | activity N–1 related record (polymorphic), N–1 owner; task 0–1 recurrence parent |
| APIs | `GET/POST /tasks`, `PATCH /tasks/{id}`, `POST /tasks/{id}/complete`, `GET /timeline?relatedType=&relatedId=&cursor=`, `POST /activities` (log call/meeting), `GET/POST /notes`, `GET /me/agenda` |
| UI screens | My tasks (today/overdue/upcoming), timeline component, log-activity dialog, calendar view, activity type settings |
| Permissions | `task.read:*`, `task.manage:own/all`, `activity.log`, `note.create` |
| Dependencies | 6.2, notifications (6.17), calendar integration (6.15) |

### 6.8 Communication

| Aspect | Design |
|---|---|
| Submodules | Channel accounts (WhatsApp numbers, email mailboxes, SMS senders, phone numbers); templates; outbound sends; inbound inbox; conversations; consent and window enforcement; cost meter |
| Features | WhatsApp Cloud API via Embedded Signup (Tech Provider) or BSP adapter; template sync and status webhooks; one-to-one and bulk sends; 24-hour window tracking; email via ESP and mailbox sync; SMS with DLT entity/header/template ids; click-to-call with call logs and recordings; unified conversation inbox with assignment; every message logged to the timeline |
| Business rules | Outside the 24-hour window only approved templates can be sent; marketing templates route to the Marketing Messages API before 13 Oct 2027; SMS text must match a registered DLT template; opt-out blocks sends; per-tenant daily caps from `edition_limits`; all inbound webhooks deduped on provider message id |
| Main entities | `channel_accounts`, `message_templates`, `conversations`, `messages` (partitioned), `message_status_events`, `communication_logs`, `call_logs`, `inbound_webhook_inbox`, `channel_usage_daily` |
| Relationships | conversation N–1 contact/lead, N–1 channel account, 1–N messages; message N–1 template (optional) |
| APIs | `GET/POST /channels`, `POST /channels/whatsapp/embedded-signup/callback`, `GET/POST /templates`, `POST /templates/{id}/submit`, `POST /messages` (`{channel, to, templateId|text, variables}`), `POST /messages/bulk` (job), `GET /conversations?status=open&assignee=me`, `POST /conversations/{id}/assign`, `POST /calls/click-to-call`, `POST /hooks/{provider}` (inbound, signature-verified) |
| UI screens | Unified inbox, conversation pane with template picker and window countdown, channel settings, template manager, bulk-send wizard with cost estimate, call log |
| Permissions | `message.send`, `message.bulk_send`, `conversation.read:own/team/all`, `channel.manage`, `template.manage` |
| Dependencies | 6.3, 6.4, 6.15, workflow actions (6.9) |

### 6.9 Workflow automation

| Aspect | Design |
|---|---|
| Submodules | Definitions and versions; trigger matcher; condition evaluator; action executors; durable timers; run log; DLQ and retry; routing hand-off |
| Features | Record triggers (created, updated with field-changed filters, stage changed, deleted), time triggers (relative to date fields, recurring schedules), inbound webhook and manual triggers; JSON rule-tree conditions; actions (update field, assign/round-robin, create task, send email/WhatsApp/SMS, notify, webhook, create record, add note, wait, branch, escalate); versioned definitions; run history with step inputs/outputs; retry from step |
| Business rules | Published versions are immutable; in-flight runs pin their version; loop guard by causal depth (max 3) and per-record enrollment cap; per-tenant concurrency and action quotas; documented execution order (Part 10) |
| Main entities | `workflow_definitions`, `workflow_versions`, `workflow_runs`, `workflow_step_runs`, `workflow_timers`, `workflow_dead_letters`, `workflow_enrollments` |
| Relationships | definition 1–N versions; version 1–N runs; run 1–N step runs and timers |
| APIs | `GET/POST /workflows`, `POST /workflows/{id}/versions`, `POST /workflows/{id}/publish`, `POST /workflows/{id}/pause`, `POST /workflows/{id}/test` (dry run against a record), `GET /workflows/{id}/runs`, `GET /workflow-runs/{id}`, `POST /workflow-runs/{id}/retry?fromStep=` |
| UI screens | Workflow list with health, visual builder, condition builder, run history and run detail, failure report |
| Permissions | `workflow.read`, `workflow.manage`, `workflow.publish`, `workflow.retry` |
| Dependencies | Outbox, job runner, 6.8 executors |

### 6.10 Campaigns

| Aspect | Design |
|---|---|
| Submodules | Campaigns; members; UTM and source tracking; ad-platform sync; attribution |
| Features | Campaign records with budget/actual cost and expected revenue (Salesforce model); member statuses; first-touch/last-touch attribution from UTM, `gclid`, `leadgen_id`; Meta Conversions API for CRM and Google offline conversions sent on stage changes; WhatsApp/email broadcast linked to campaigns |
| Business rules | Original source is write-once; latest source updates on each new touch; conversion events sent once per stage per lead (idempotent) |
| Main entities | `campaigns`, `campaign_members`, `touchpoints`, `ad_accounts`, `conversion_events` |
| Relationships | campaign N–N leads/contacts via members; touchpoint N–1 lead |
| APIs | `GET/POST /campaigns`, `POST /campaigns/{id}/members`, `GET /campaigns/{id}/roi`, `POST /integrations/meta/capi/test` |
| UI screens | Campaign list and detail with funnel and ROI, attribution report |
| Permissions | `campaign.read`, `campaign.manage` |
| Dependencies | 6.3, 6.8, 6.15 |

### 6.11 Support

| Aspect | Design |
|---|---|
| Submodules | Tickets; SLA policies; business hours; queues; CSAT; knowledge articles (later) |
| Features | Tickets from email, WhatsApp, form, API; priority-based SLA (first response, next response, resolution) on business hours with reminders and escalations (LeadSquared/Odoo model); assignment rules reuse the routing engine |
| Business rules | SLA clocks pause in configured statuses; breach emits `ticket.sla_breached` for workflows |
| Main entities | `tickets`, `ticket_messages`, `sla_policies`, `sla_timers`, `business_hours`, `csat_responses` |
| Relationships | ticket N–1 contact/account, N–1 owner/queue |
| APIs | `GET/POST /tickets`, `PATCH /tickets/{id}`, `POST /tickets/{id}/reply`, `GET/POST /sla-policies` |
| UI screens | Ticket queue, ticket detail, SLA settings |
| Permissions | `ticket.read:*`, `ticket.manage`, `sla.manage` |
| Dependencies | 6.8, 6.9 |

### 6.12 Reports and analytics

| Aspect | Design |
|---|---|
| Submodules | Report types catalogue; report builder; dashboards; scheduled delivery; rollups |
| Features | Tabular, summary and matrix reports over report types (object + allowed joins); filters via the shared DSL; charts; dashboards with widgets and "view as running user"; scheduled email/PDF; funnel and velocity from stage history; rep activity leaderboard |
| Business rules | All reports apply record-access predicates of the viewer; governors per plan (max rows, joins, timeout); heavy aggregates served from rollup tables |
| Main entities | `report_definitions`, `dashboards`, `dashboard_widgets`, `report_schedules`, rollups (`daily_pipeline_stats`, `daily_lead_stats`, `daily_activity_stats`) |
| Relationships | dashboard 1–N widgets → report definitions |
| APIs | `GET /report-types`, `POST /reports/run`, `GET/POST /reports`, `GET/POST /dashboards`, `POST /reports/{id}/schedule`, `GET /reports/{id}/export` |
| UI screens | Dashboard home, report builder, report viewer, schedule dialog |
| Permissions | `report.read`, `report.create`, `report.export`, `dashboard.manage` |
| Dependencies | All data modules; read replica later |

### 6.13 Products and services

| Aspect | Design |
|---|---|
| Submodules | Product catalogue; price lists; tax rates (GST) |
| Features | Products/services with SKU, unit, HSN/SAC code, tax rate; price lists per currency; line items on deals auto-calculating deal amount |
| Business rules | Archived products cannot be added; price snapshot copied to line items |
| Main entities | `products`, `price_lists`, `price_list_items`, `tax_rates` |
| Relationships | deal line item N–1 product |
| APIs | `GET/POST /products`, `PATCH /products/{id}`, `GET/POST /price-lists` |
| UI screens | Product list, product editor, price lists |
| Permissions | `product.read`, `product.manage` |
| Dependencies | 6.6 |

### 6.14 Documents and quotations

| Aspect | Design |
|---|---|
| Submodules | Files and attachments; document templates; quotations; e-signature (integration) |
| Features | Attachments via presigned upload with virus scanning; quote builder from deal line items; PDF generation from templates with merge fields; quote versions and statuses (draft, sent, accepted, rejected, expired); share link; optional e-sign provider; payment link on acceptance |
| Business rules | Accepted quote locks; one primary quote per deal syncs amount (Salesforce `SyncedQuoteId` idea); files downloadable only via short-lived signed URLs after permission check |
| Main entities | `attachments`, `document_templates`, `quotes`, `quote_line_items`, `quote_versions` |
| Relationships | quote N–1 deal; attachment N–1 any record (polymorphic) |
| APIs | `POST /files/upload-url`, `POST /files/{id}/complete`, `GET /files/{id}/download-url`, `GET/POST /quotes`, `POST /quotes/{id}/pdf`, `POST /quotes/{id}/send`, `POST /public/quotes/{token}/accept` |
| UI screens | Quote builder, template editor, attachment panel |
| Permissions | `quote.manage`, `quote.approve`, `file.upload`, `template.manage` |
| Dependencies | 6.6, 6.13, 6.15 |

### 6.15 Integrations

| Aspect | Design |
|---|---|
| Submodules | Connection registry (OAuth/API keys); inbound webhook gateway; outbound webhooks; public API keys and OAuth apps; provider adapters (Meta, Google, Microsoft, Exotel, MSG91, Razorpay, Zoho Books, Tally agent); renewal scheduler; migration importers |
| Features | Per-tenant encrypted credentials; signature verification on raw body; inbox table with unique provider event id; Standard Webhooks outbound with retries and delivery log; subscription/watch renewal jobs; CSV and CRM-to-CRM migration |
| Business rules | Webhook endpoints must be HTTPS and pass SSRF filtering; endpoints disabled after persistent failure or HTTP 410; tokens refreshed before expiry; long-lead approvals (Meta App Review, Google verification) tracked as onboarding tasks |
| Main entities | `integration_connections`, `inbound_webhook_inbox`, `webhook_endpoints`, `webhook_messages`, `webhook_attempts`, `api_keys`, `oauth_clients` |
| Relationships | connection N–1 tenant; webhook endpoint 1–N attempts |
| APIs | `GET /integrations`, `POST /integrations/{provider}/connect`, `GET /integrations/{provider}/callback`, `DELETE /integrations/{id}`, `GET/POST /webhook-endpoints`, `POST /webhook-endpoints/{id}/test`, `POST /webhook-messages/{id}/replay`, `GET/POST /api-keys` |
| UI screens | Integrations marketplace, connection detail with health, webhook endpoints and delivery log, API keys |
| Permissions | `integration.manage`, `webhook.manage`, `apikey.manage` |
| Dependencies | 6.1; consumed by 6.3, 6.7, 6.8, 6.10, 6.14 |

### 6.16 AI assistant

| Aspect | Design |
|---|---|
| Submodules | AI gateway (provider abstraction, BYOK); prompt templates; usage ledger and caps; summarisation; drafting; scoring models; copilot tools |
| Features | Summaries of records and conversations; reply drafting; predictive probability; NL search to filter DSL; copilot actions executed through the same APIs with the user's permissions and explicit confirmation for writes |
| Business rules | PII masking before external LLM calls where configured; per-tenant monthly AI credit cap; every AI call logged (prompt template id, tokens, cost, user); AI never bypasses record access |
| Main entities | `ai_providers`, `ai_prompt_templates`, `ai_usage_ledger`, `ai_feedback`, `scoring_models` |
| Relationships | usage ledger N–1 user/tenant |
| APIs | `POST /ai/summarize`, `POST /ai/draft`, `POST /ai/search`, `POST /ai/copilot` (streamed via SignalR), `GET /ai/usage` |
| UI screens | Summary cards on record pages, draft button in composer, copilot side panel, AI usage settings |
| Permissions | `ai.use`, `ai.manage` |
| Dependencies | 6.12 (query layer), 6.2 (permissions) |

### 6.17 Administration

| Aspect | Design |
|---|---|
| Submodules | Custom fields and layouts; picklists; custom objects (later); data import/export; recycle bin; audit log viewer; notification preferences; data retention; sandbox (later) |
| Features | Field definitions per object (type, required, options, validation, FLS, searchable/filterable); layout and section ordering; recycle bin with restore (HubSpot keeps 90 days); audit log search; retention policies for activities and messages |
| Business rules | Field `api_name` immutable; deleting a field soft-deletes the definition and schedules a jsonb cleanup job; per-tenant index budget for filterable custom fields |
| Main entities | `field_definitions`, `layouts`, `picklist_options`, `object_definitions`, `custom_records`, `recycle_bin`, `audit_log`, `notifications`, `notification_preferences` |
| Relationships | field definition N–1 object type |
| APIs | `GET/POST /admin/fields?object=lead`, `PATCH /admin/fields/{id}`, `GET/PUT /admin/layouts/{object}`, `GET /admin/audit?entity=&actor=&from=`, `GET /admin/recycle-bin`, `POST /admin/recycle-bin/{id}/restore`, `GET /notifications`, `POST /notifications/read` |
| UI screens | Field manager, layout designer, picklist editor, audit log viewer, recycle bin, notification settings |
| Permissions | `admin.fields`, `admin.layouts`, `audit.read`, `data.restore` |
| Dependencies | 6.1, 6.2 |

### 6.18 Build order

| Step | Modules | Reason |
|---|---|---|
| 1 | 6.1 Auth/Org (fail-closed tenancy, RLS), 6.2 Users/Roles/Teams, 6.17 audit + notifications | Everything else depends on identity, tenancy and permissions |
| 2 | 6.3 Leads (CRUD, capture, dedupe, basic round-robin), 6.4 Contacts, 6.5 Accounts | Core data and the first value moment |
| 3 | 6.6 Deals/Pipelines with stage history, 6.7 Tasks/Activities/Timeline | Completes the sales loop |
| 4 | Outbox + job runner, 6.9 Workflow v1 (instant actions), 6.8 Communication (email, WhatsApp one-to-one) | Automation and the India-critical channel |
| 5 | 6.12 dashboards v1, 6.17 custom fields + saved views | Visibility and tenant flexibility |
| 6 | 6.15 Integrations (webhook gateway, outbound webhooks, Meta Lead Ads, Google Ads, telephony, SMS DLT), 6.9 v2 (timers, retries, run log), routing v2 (availability, SLA) | Differentiators |
| 7 | 6.13 Products, 6.14 Quotes/Documents, 6.12 report builder, forecasting | Revenue features |
| 8 | 6.10 Campaigns/attribution, 6.11 Support, unified inbox, bulk WhatsApp | Expansion |
| 9 | 6.16 AI assistant, enterprise identity and isolation | Premium tiers |

---

## Part 7. Technical architecture

### 7.1 Current mini-CRM project state

The repository is further along than a greenfield project, and most recommendations build on its decisions rather than replace them. Facts below come from the project's README, csproj files, `docs/DECISIONS.md` and `docs/DATABASE.md` as summarised in the architecture notes, plus one finding verified directly in code.

| Area | Current state | Assessment |
|---|---|---|
| Shell and front end | Electron 45.2.3 desktop shell hosting Angular 22.2 (standalone components, Signals, Reactive Forms), Tailwind v4, `@angular/cdk ^22.2.7` | Modern; migrate Reactive Forms to Signal Forms incrementally |
| Backend | ASP.NET Core 10.0 LTS modular monolith with Minimal APIs; projects MiniCRM.Api, .Application (Auth, Comments, Companies, Dashboard, Employees, Kanban, Leads, Notifications, WhatsApp), .Domain, .Infrastructure | Layered "clean architecture" with modules as folders; evolve to module assemblies |
| Data | PostgreSQL 18, EF Core 10 + Npgsql 10.0.3; single shared database; tenant key `CompanyId` (uuid) on tenant-owned entities; composite child FKs `(CompanyId, LeadId)` | Good foundation for shared-schema multi-tenancy |
| Tenancy enforcement | ADR 001: application-enforced multi-tenancy for V1, RLS deferred; `ITenantContext` from JWT claims; global query filters; `SaveChangesAsync` write enforcer; `IgnoreQueryFilters()` only in policy-protected platform-owner handlers | **Filter fails open (see below)** |
| Auth | JWT HMAC-SHA256, 15-minute access tokens, 7-day rotated refresh tokens, PBKDF2 hashing | Keep; add reuse detection and MFA |
| Real time | SignalR with WebSockets and SSE fallback; per-company channels | Keep; add Redis backplane at 2+ instances |
| Integrations | WhatsApp inbound webhook with a durable inbox, HMAC-SHA256 verification and `CryptographicOperations.FixedTimeEquals` | Correct pattern; generalise to all providers |
| Concurrency | Integer `Version` token, 409 on conflict | Expose as ETag/If-Match |
| Tooling | Microsoft.AspNetCore.OpenApi 10.0.9, Serilog.AspNetCore, health checks, ClosedXML, xUnit/Moq/WebApplicationFactory/Vitest | Good |
| Missing | No Hangfire, Quartz, MassTransit, Wolverine, Redis, OpenTelemetry or Polly; no outbox; no job framework; no custom-field model | Gaps addressed in 7.2 |

**Verified finding: the tenant query filter fails open.** `backend/src/MiniCRM.Infrastructure/Data/MiniCrmDbContext.cs`, lines 43–58, defines the filter for `CompanyUser`, `Lead`, `Message`, `LeadActivity`, `LeadComment` and `WhatsAppAccount` as:

```csharp
modelBuilder.Entity<Lead>()
    .HasQueryFilter(l => !HasTenant || l.CompanyId == CurrentTenantCompanyId);
```

`HasTenant` is false whenever `ITenantContext.CurrentCompanyId` is null or `Guid.Empty`, and in that case the predicate collapses to `true`: **every tenant's rows are returned**. Today this is masked because HTTP endpoints check `tenantContext.HasTenant` before calling services. It becomes a cross-tenant data leak the moment code runs without an HTTP tenant: background jobs, the workflow engine, outbox dispatchers, webhook processors (including the existing WhatsApp inbox processor if it ever queries through the context before resolving the tenant), anonymous endpoints such as public forms, or a future developer who forgets the guard. The fix has three parts.

```csharp
// 1) Fail-closed, named filters (EF Core 10 supports multiple named filters per entity)
modelBuilder.Entity<Lead>()
    .HasQueryFilter("Tenant", l => l.CompanyId == CurrentTenantCompanyId) // null => matches nothing
    .HasQueryFilter("SoftDelete", l => !l.IsDeleted);

// 2) Explicit, audited bypass for platform/system jobs only
var all = db.Leads.IgnoreQueryFilters(["Tenant"]);   // only inside ISystemScope, logged

// 3) A system job that works per tenant sets the tenant explicitly
using (tenantScope.Begin(companyId)) { /* queries are filtered and RLS-checked */ }
```

```sql
-- 4) Database wall: PostgreSQL RLS that fails closed when no tenant is set
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON leads
  USING      (company_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (company_id = current_setting('app.tenant_id', true)::uuid);
-- per transaction, from an EF Core DbTransactionInterceptor or unit of work:
SELECT set_config('app.tenant_id', @tenantId, true);  -- true = transaction-local (SET LOCAL)
```

Because `current_setting('app.tenant_id', true)` returns NULL when unset, the policy matches no rows, so a forgotten tenant context produces an empty result instead of a leak. PostgreSQL documents that table owners bypass RLS unless `FORCE ROW LEVEL SECURITY` is set and that superusers and `BYPASSRLS` roles always bypass it, so the application must connect as a non-owner, `NOBYPASSRLS` role and run migrations with a separate owner role ([PostgreSQL RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)). EF Core 10's named filters make the bypass explicit and granular ([EF Core 10 what's new](https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-10.0/whatsnew)).

**ADR 001 should be revisited.** Two of its stated reasons for deferring RLS are contradicted by primary documentation: enabling RLS and creating policies is "always the privilege of the table owner only", not a superuser privilege; and `SET LOCAL` / `set_config(…, true)` is transaction-scoped, so it does not leak across pooled connections the way session-level `SET` does ([PostgreSQL RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html); [PgBouncer features](https://www.pgbouncer.org/features.html)). Compatibility of transaction-local settings with PgBouncer transaction pooling is an inference that should be confirmed with an integration test [INF]. Microsoft notes that many multitenant solutions skip RLS because identity propagation is complex ([Azure multitenant storage](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)); in a codebase that is about to add background workers, that complexity is cheaper than the leak risk.

### 7.2 The twenty architecture decisions

| # | Topic | Recommendation [REC] | Pros | Cons / risks | Change when |
|---|---|---|---|---|---|
| 1 | Multi-tenancy model | Shared database, shared schema, `tenant_id` on every row ("pool"); dedicated-DB "stamp" tier later for enterprise/regulated tenants | Highest density, one migration path, Citus-compatible | Noisy neighbours; per-tenant restore is harder | A tenant needs residency, own keys or isolated restore |
| 2 | Database schema | One Postgres schema per module (`crm`, `comms`, `automation`, `iam`…); UUIDv7 keys (`uuidv7()` in PG18); `tenant_id` first in composite indexes | Locality, module ownership, clear boundaries | Cross-module joins need discipline | — |
| 3 | Tenant isolation | Fail-closed EF named filters + FORCE RLS + per-transaction `set_config`; app role non-owner, NOBYPASSRLS; separate BYPASSRLS role for audited platform jobs | Defence in depth; leaks become empty results | Every unit of work needs a transaction | — |
| 4 | Authentication | Keep JWT + rotating refresh with reuse detection; add TOTP/passkeys; move issuance to OpenIddict (Apache-2.0) or Keycloak when SSO/SCIM arrives; Electron uses Authorization Code + PKCE via system browser | Standards-based, free | Self-hosted IdP to operate | Enterprise SSO demand |
| 5 | Authorization | RBAC permissions with Own/Team/All scopes; record access predicate (owner, subordinates via role closure, teams, `record_shares`); field-level security from field definitions; resource-based checks via `IAuthorizationService` | Covers HubSpot-to-Salesforce range in SQL | Predicate complexity in reports | ReBAC (OpenFGA) only if sharing graphs become complex |
| 6 | API | Resource-oriented REST, Minimal API groups per module, URL versioning, keyset pagination, JSON filter DSL, `Idempotency-Key`, ETag/If-Match, RFC 9457 ProblemDetails, built-in OpenAPI | Predictable, cacheable, client-generatable | Filter DSL needs allowlisting | GraphQL only for a partner ecosystem |
| 7 | Background jobs | Postgres transactional outbox + workers using `FOR UPDATE SKIP LOCKED`; Quartz.NET (Apache-2.0) or Hangfire Open (LGPL, community PostgreSQL storage) for cron; Wolverine (MIT) as an alternative; avoid MassTransit v9 (commercial) | No broker to run; exactly-once handoff from DB writes | Polling latency; Postgres load | Add RabbitMQ/Service Bus when extracting services |
| 8 | Workflow engine | Purpose-built engine on Postgres (Part 10): versioned JSON definitions, outbox triggers, durable timers, Polly retries, DLQ, run log | Controllable, tenant-aware, cheap | Build effort | Temporal only for multi-week code-defined orchestrations |
| 9 | Webhooks | Inbound: raw-body signature check, inbox table unique on provider event id, 200 fast, async processing. Outbound: Standard Webhooks (`webhook-id`/`-timestamp`/`-signature`, HMAC v1), retries ~3 days with jitter, 410 disables, SSRF-filtering connect callback | Industry-standard, debuggable | Delivery worker to operate | — |
| 10 | Real-time | SignalR groups `tenant:{id}`, `user:{id}`, `record:{type}:{id}` joined server-side from claims; thin invalidation events; publish from outbox dispatcher; Redis backplane at 2+ nodes | Respects FLS and sharing (clients refetch) | Extra fetch per event | Azure SignalR at tens of thousands of connections |
| 11 | File storage | S3-compatible or Azure Blob, key prefix `t/{tenant}/…`, presigned PUT/GET (Valet Key), ClamAV quarantine scan | Offloads bandwidth; tenant-scoped | Scan pipeline | — |
| 12 | Search | PostgreSQL FTS (`tsvector` generated column + GIN) and `pg_trgm` for names/emails/phones, tenant-scoped indexes | No extra system | Limited relevance ranking | OpenSearch/Typesense for cross-object typo-tolerant search at >~10M rows |
| 13 | Caching | HybridCache (L1 memory + Redis L2) for permission sets, field definitions, workflow definitions, pipeline config; keys `t:{tenant}:…` with tag invalidation | Stampede protection; simple | Redis to operate at scale | — |
| 14 | Reporting | Tier 1 replica queries; tier 2 per-tenant rollup tables updated from outbox events; tier 3 ClickHouse via CDC for large tenants | Fast dashboards; isolates OLTP | Rollup maintenance | Ad-hoc analytics demand |
| 15 | Audit | Append-only `audit_log` written in the same transaction by an EF SaveChanges interceptor (actor, action, entity, field diffs, IP, correlation id); app role has INSERT/SELECT only; monthly partitions | Complete, tamper-resistant | Storage growth | Long retention → archive to object storage |
| 16 | Integrations | Connection registry with encrypted tokens and sync cursors; provider adapters; renewal scheduler for watches/subscriptions; long-lead verifications tracked | Uniform, testable | Many providers | — |
| 17 | Logging and monitoring | OpenTelemetry traces/metrics/logs (ASP.NET Core, HttpClient, Npgsql, EF Core) → OTLP; Serilog enrichers for tenant, user, correlation; .NET Aspire for local orchestration; per-tenant SLO metrics | Vendor-neutral | PII in logs must be redacted | — |
| 18 | Backup and DR | Managed Postgres PITR or pgBackRest/WAL-G; RPO ≤ 5 min, RTO ≤ 1 h; tenant export/import tool for per-tenant restore and DSAR; quarterly restore drills | Proven | Per-tenant restore is indirect in a shared DB | Dedicated-DB tier |
| 19 | Security | OWASP ASVS 5.0 L2 as acceptance checklist; TLS; encryption at rest; secrets in Key Vault/Secrets Manager; Data Protection/KMS for tokens and webhook secrets; DPDP/GDPR consent, DSAR and erasure | Auditable baseline | Effort | BYOK for regulated tenants |
| 20 | Scalability | Vertical primary + read replica → time-partition hot append-only tables (pg_partman) → move large tenants to stamps → Citus distributed by `tenant_id` only if one primary is insufficient; per-tenant rate limits and job fairness | Incremental, no premature distribution | Partition keys must be in PKs | Measured saturation |

Sources for the table: [Azure multitenant storage](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data), [PostgreSQL RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html), [EF Core 10](https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-10.0/whatsnew), [Standard Webhooks spec](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md), [Hangfire pricing](https://www.hangfire.io/pricing/), [MassTransit v9](https://masstransit.massient.com/introduction/v9-announcement), [Duende Community Edition](https://duendesoftware.com/products/communityedition), [Temporal .NET timers](https://docs.temporal.io/develop/dotnet/workflows/timers). Items 11–14 and 17–19 rest on official docs that were not re-fetched [DNR].

### 7.3 Key mechanisms in more detail

**Tenancy model choice.** Microsoft's guidance describes the shared multitenant database as giving the "highest density … lowest financial cost" and explicitly endorses a hybrid: "use a multitenant database for most of your tenants but deploy single-tenant stamps for tenants who pay more or who have unusual requirements"; it lists table-per-tenant and "column-level tenant customization" as antipatterns and warns that restoring one tenant from a shared database means restoring elsewhere and extracting rows ([Azure multitenant storage](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)). Schema-per-tenant is rejected because catalog bloat and N-times migrations hurt at thousands of tenants and EF Core model caching per schema is awkward [INF].

**Authorization layers.** Requests pass five gates in order: tenant isolation (filter + RLS); RBAC permission (`lead.update`) from a cached permission set keyed by `(tenant, user, perm_version)`; record access predicate compiled into the EF query; field-level security that strips or masks fields in read DTOs and rejects writes to read-only fields; and resource-based checks for destructive actions. The record predicate is:

```sql
-- visible leads for user :me with scope 'team' plus shares
WHERE l.tenant_id = :t AND (
      l.owner_id = :me
   OR l.owner_id IN (SELECT ur.user_id FROM user_roles ur
                     JOIN role_ancestors ra ON ra.descendant_role_id = ur.role_id
                     WHERE ra.ancestor_role_id = :my_role)          -- subordinates
   OR l.team_id = ANY(:my_team_ids)
   OR (l.owner_id IS NULL AND :include_unassigned)
   OR EXISTS (SELECT 1 FROM record_shares s
              WHERE s.tenant_id = :t AND s.record_type = 'lead' AND s.record_id = l.id
                AND s.principal_id = ANY(:my_principal_ids)))        -- user, roles, teams, groups
```

This mirrors Salesforce's union-of-grants model with shares written to principals rather than users ([Salesforce sharing](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)).

**Outbox and job runner.** Domain events are harvested by a SaveChanges interceptor into `outbox_messages` in the same transaction. A dispatcher claims batches:

```sql
UPDATE outbox_messages SET locked_until = now() + interval '30 seconds', lock_owner = :worker
WHERE id IN (SELECT id FROM outbox_messages
             WHERE processed_at IS NULL AND available_at <= now()
               AND (locked_until IS NULL OR locked_until < now())
             ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED)
RETURNING *;
```

`LISTEN/NOTIFY` on a direct (non-PgBouncer) connection can wake the dispatcher. PostgreSQL documents `SKIP LOCKED` as a way "to avoid lock contention with multiple consumers accessing a queue-like table" [DNR] ([SELECT … FOR UPDATE](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)). Library licensing matters here: MassTransit v9 is a commercial product from Massient, MediatR also went commercial, and Hangfire's Pro features (batches, throttling, Redis storage) are paid tiers from $500/year ([MassTransit v9](https://masstransit.massient.com/introduction/v9-announcement); [Hangfire pricing](https://www.hangfire.io/pricing/)).

**API conventions.** Keyset pagination uses an opaque cursor of `(sort_value, id)` with `WHERE tenant_id = $t AND (updated_at, id) < ($v, $id) ORDER BY updated_at DESC, id DESC`; idempotency keys live in `idempotency_keys(tenant_id, key, request_hash, response…)` with a unique `(tenant_id, key)` inserted in the same transaction, returning the stored response on replay and 422 if the body differs; rate limits use ASP.NET Core's `PartitionedRateLimiter` keyed by tenant with per-plan token buckets, plus a Redis-backed limiter once there is more than one instance because the middleware is in-memory per instance [INF] ([ASP.NET Core rate limiting](https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit)).

**Webhooks outbound.** The Standard Webhooks specification defines `webhook-id` (stable across retries), `webhook-timestamp` and `webhook-signature` (HMAC-SHA256 over `id.timestamp.payload`, `whsec_` secrets, multiple signatures during key rotation), recommends payloads under about 20 KB, a retry schedule of immediately, 5 s, 5 min, 30 min, 2 h, 5 h, 10 h, 14 h, 20 h and 24 h with jitter, treats 410 as "disable endpoint", 429/502/504 as throttling, 15–30 s timeouts and routing deliveries through an SSRF-filtering proxy ([Standard Webhooks](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md)). Implement the SSRF guard with a `SocketsHttpHandler.ConnectCallback` that rejects private, loopback, link-local and metadata ranges at connect time, which also defeats DNS rebinding [REC].

**Real-time.** Join SignalR groups only server-side from claims, authorise record-level groups before joining, send thin `{type, id, version}` events and let clients refetch so FLS and sharing apply; redact the `access_token` query string from logs [REC] ([SignalR auth](https://learn.microsoft.com/aspnet/core/signalr/authn-and-authz), [DNR]).

**Reporting and partitioning.** Materialised views refresh globally rather than per tenant, so prefer per-tenant rollup tables (`daily_pipeline_stats`) maintained from outbox events; partition `activities`, `messages`, `audit_log`, `webhook_attempts` and `workflow_step_runs` by month with pg_partman and include the partition key in primary keys [REC].

### 7.4 Modular monolith now, extraction later

Keep one deployable but enforce module boundaries: one assembly per module (`Modules.Leads`, `Modules.Leads.Contracts`), one `DbContext` and Postgres schema per module on the same database, no cross-module EF navigations, cross-module reads through contracts or read-model copies, writes publishing outbox events, and architecture tests (NetArchTest/ArchUnitNET) to keep it honest. Inside modules, use vertical slices (endpoint + handler + validator + DTO) that map naturally onto Minimal API groups, without a generic repository over EF Core [REC]. Microsoft's advice to "keep your architecture as simple as possible, while still meeting your requirements" supports this starting point ([Azure multitenant storage](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)).

| Extraction order | Component | Why first | First step |
|---|---|---|---|
| 1 | Outbound delivery (webhooks, email, WhatsApp, SMS send) | I/O-bound, failure-isolating, SSRF-sensitive, scales independently | Separate Worker host from the same solution in a private subnet |
| 2 | Automation workers | Tenant bursts must not affect API latency | Worker host consuming workflow jobs |
| 3 | Search indexer + search cluster | Only when Postgres FTS is outgrown | Index from outbox |
| 4 | Reporting/analytics pipeline | Large-tenant ad-hoc queries | CDC/outbox → ClickHouse |
| Last | CRM core, identity, permissions | Highest transactional coupling | Stay in monolith |

The first "extraction" should be a second host process (API host + Worker host sharing module assemblies), which delivers most of the isolation without a network boundary [INF].

### 7.5 Angular implementation baseline

Angular 22 (released 2026-06-03) is the active major and v21 is LTS until June 2027 ([Angular releases](https://angular.dev/reference/releases)). Since v22, components default to OnPush (the old default is renamed `Eager`), Signal Forms and `resource()`/`rxResource()`/`httpResource()` are stable, HttpClient uses Fetch by default (upload progress is not supported with Fetch), and TypeScript 6 is required ([Ninja Squad: Angular 22](https://blog.ninja-squad.com/2026/06/03/what-is-new-angular-22.0)). Zoneless change detection is stable and the default for new projects; sources disagree on whether that happened in v21 or v22. Existing components that relied on implicit Default change detection should be marked `ChangeDetectionStrategy.Eager` or converted to signals [REC]. Part 11 covers screen-level implementation.

---

## Part 8. Database design

Everything in this part is a design recommendation [REC] built on PostgreSQL 18 features verified in the architecture notes (native `uuidv7()`, RLS, jsonb with GIN, declarative partitioning). It uses `tenant_id` as the generic name; in the existing codebase that column is `CompanyId`, and nothing requires renaming it.

### 8.1 Conventions that apply to every table

| Convention | Rule | Reason |
|---|---|---|
| Primary keys | `id uuid DEFAULT uuidv7()` | Time-ordered keys reduce B-tree page splits compared with random v4 UUIDs; PG18 provides `uuidv7()` natively ([PostgreSQL UUID functions](https://www.postgresql.org/docs/current/functions-uuid.html)) |
| Tenant column | `tenant_id uuid NOT NULL` on every tenant-owned table, first column of every composite index, covered by an RLS policy | Isolation, index locality, Citus-ready distribution key |
| Tenant-safe foreign keys | `UNIQUE (tenant_id, id)` on parents; children reference `(tenant_id, parent_id)` | Makes cross-tenant references impossible at the database level; the repo already does this with `(CompanyId, LeadId)` |
| Timestamps | `created_at`, `updated_at timestamptz NOT NULL DEFAULT now()`, `created_by`, `updated_by uuid` | Audit and sync cursors |
| Concurrency | `version int NOT NULL DEFAULT 1`, incremented per update, exposed as ETag | Matches the repo's existing integer `Version` |
| Soft delete | `deleted_at timestamptz NULL` on user-facing business records only; a named `SoftDelete` query filter; recycle bin purge after 30 days | Users expect undo; logs and join tables do not need it |
| Custom fields | `custom jsonb NOT NULL DEFAULT '{}'` on objects that support custom fields | See 8.5 |
| Money | `amount numeric(18,2)` + `currency char(3)`; tenant default currency on `tenants` | Avoid float rounding; multi-currency later |
| Text search | Generated `search tsvector` column + GIN on searchable objects; `pg_trgm` GIN on name/email/phone | Global search without an extra service |
| Partitioning | Monthly range partitions (pg_partman) on high-volume append-only tables, partition key included in PK | `activities`, `messages`, `audit_log`, `webhook_attempts`, `workflow_step_runs`, `outbox_messages` (optional) |

### 8.2 Table inventory

**Identity, tenancy and access control**

| Table | Purpose | Key columns | Keys and FKs | Tenant-owned | Indexes / unique | Soft delete / history / audit |
|---|---|---|---|---|---|---|
| `tenants` | The customer organisation (the repo's `Companies`) | name, slug, plan, status, default_currency, timezone, locale, data_region, settings jsonb | PK id | Root (no RLS; platform-only access) | UNIQUE slug | Status-based suspend; audited |
| `users` | Global identity | email (citext), password_hash, mfa_secret_enc, status, last_login_at | PK id | No (global) | UNIQUE email | Disable, never hard delete; audited |
| `tenant_memberships` | User-in-tenant link (repo `CompanyUser`) | tenant_id, user_id, role_id, manager_id, status, invited_at | PK id; FK user, role | Yes | UNIQUE (tenant_id, user_id) | Deactivate; audited |
| `roles` | Hierarchical roles | tenant_id, name, parent_role_id, is_system | PK id; self-FK | Yes | UNIQUE (tenant_id, name) | Audited |
| `role_ancestors` | Closure table for "subordinates" visibility | tenant_id, ancestor_role_id, descendant_role_id, depth | PK (ancestor, descendant) | Yes | (tenant_id, ancestor_role_id) | Rebuilt on role change |
| `permission_sets` | Named bundles of permissions (profiles) | tenant_id, name, is_system | PK id | Yes | UNIQUE (tenant_id, name) | Audited |
| `permissions` | Grants per set | permission_set_id, object_type, action (read/create/update/delete/export/…), scope (own/team/all) | PK id; FK set | Yes | UNIQUE (set_id, object_type, action) | Audited; bumps `perm_version` |
| `field_permissions` | Field-level security | permission_set_id, field_definition_id, access (hidden/read/edit) | PK id | Yes | UNIQUE (set_id, field_id) | Audited |
| `teams` | Groups for assignment and visibility | tenant_id, name, lead_user_id | PK id | Yes | UNIQUE (tenant_id, name) | Soft delete |
| `team_members` | Team membership | tenant_id, team_id, user_id, is_active_for_assignment | PK (team_id, user_id) | Yes | (tenant_id, user_id) | History via audit |
| `record_shares` | Manual / rule-based sharing | tenant_id, record_type, record_id, principal_type, principal_id, access (read/edit), reason (manual/rule/team) | PK id | Yes | UNIQUE (tenant_id, record_type, record_id, principal_id); (tenant_id, principal_id) | Recomputed by job for rule shares |
| `api_keys` / `oauth_clients` | Programmatic access | tenant_id, name, key_hash, scopes, last_used_at, expires_at | PK id | Yes | UNIQUE key_prefix | Revoke; audited |
| `refresh_tokens` | Session rotation | user_id, family_id, token_hash, replaced_by, revoked_at | PK id | Per user | UNIQUE token_hash | Reuse detection revokes family |

**Core CRM records**

| Table | Purpose | Key columns | Keys and FKs | Indexes / unique | Soft delete / history / audit |
|---|---|---|---|---|---|
| `leads` | Unqualified prospects (Zoho/Salesforce-style separate object) | first/last name, company_name, email, phone_e164, source, source_detail jsonb (utm, form id, ad id, Meta lead id), status, rating, score, owner_id, team_id, converted_at, converted_contact_id/account_id/deal_id, last_activity_at, next_follow_up_at, custom jsonb | FK owner (membership), team; converted FKs | (tenant_id, owner_id, status); (tenant_id, created_at DESC); (tenant_id, lower(email)); (tenant_id, phone_e164); trigram on name; GIN search | Soft delete; stage/status history in `record_field_history`; audited |
| `accounts` | Companies / organisations | name, domain, industry, size, billing address jsonb, owner_id, parent_account_id, custom | Self-FK parent | UNIQUE (tenant_id, lower(domain)) WHERE domain IS NOT NULL AND deleted_at IS NULL | Soft delete; merge history; audited |
| `contacts` | People | first/last name, email, phone_e164, whatsapp_opt_in, email_opt_in, sms_opt_in, consent jsonb, account_id, owner_id, lifecycle_stage, custom | FK account | (tenant_id, lower(email)); (tenant_id, phone_e164); (tenant_id, account_id) | Soft delete; merge history; consent history mandatory |
| `contact_accounts` | Many-to-many contact↔account with role (optional, Salesforce-style) | contact_id, account_id, role, is_primary | PK (contact_id, account_id) | (tenant_id, account_id) | Audited |
| `pipelines` | Sales processes | name, object_type (deal), is_default, sort | PK id | UNIQUE (tenant_id, name) | Archive flag |
| `pipeline_stages` | Ordered stages | pipeline_id, name, sort, probability, stage_type (open/won/lost), rotting_days, required_fields jsonb | FK pipeline | UNIQUE (pipeline_id, sort); UNIQUE (pipeline_id, name) | Archive flag; changing probability does not rewrite history |
| `deals` | Opportunities | name, account_id, primary_contact_id, pipeline_id, stage_id, amount, currency, probability, expected_close_date, owner_id, lost_reason_id, won_at, lost_at, stage_entered_at, custom | FKs account, contact, pipeline, stage | (tenant_id, pipeline_id, stage_id); (tenant_id, owner_id, expected_close_date); (tenant_id, account_id) | Soft delete; stage history; audited |
| `deal_stage_history` | Append-only stage transitions for velocity, conversion and forecasting | deal_id, from_stage_id, to_stage_id, amount_at_change, probability_at_change, changed_by, changed_at, duration_in_prev_stage | FK deal | (tenant_id, deal_id, changed_at); (tenant_id, to_stage_id, changed_at) | Append-only, never edited |
| `deal_contacts` | Buying committee | deal_id, contact_id, role | PK (deal_id, contact_id) | (tenant_id, contact_id) | Audited |
| `products` | Catalogue | sku, name, description, unit_price, currency, tax_rate, hsn_sac (India GST), is_active, custom | PK id | UNIQUE (tenant_id, sku) | Deactivate, never delete if referenced |
| `deal_line_items` | Products on a deal | deal_id, product_id, quantity, unit_price, discount_pct, total | FKs | (tenant_id, deal_id) | Audited |
| `lost_reasons` | Picklist for lost deals | name, sort | PK id | UNIQUE (tenant_id, name) | Archive |
| `tags` / `taggings` | Free-form labels | tags: name, color; taggings: tag_id, record_type, record_id | PK id; PK (tag_id, record_type, record_id) | (tenant_id, record_type, record_id) | Hard delete acceptable |
| `record_field_history` | Field-level change history for tracked fields (Salesforce-style "field history") | record_type, record_id, field, old_value jsonb, new_value jsonb, changed_by, changed_at | — | (tenant_id, record_type, record_id, changed_at) | Append-only; retention per plan |

**Activities, communication and content**

| Table | Purpose | Key columns | Keys and FKs | Indexes / unique | Notes |
|---|---|---|---|---|---|
| `tasks` | To-dos with due dates | subject, due_at, priority, status, owner_id, related_type, related_id, reminder_at, completed_at, created_by_workflow_run_id | Polymorphic `related_*` | (tenant_id, owner_id, status, due_at); (tenant_id, related_type, related_id) | Soft delete; audited |
| `activities` | Unified timeline (calls, meetings, emails, WhatsApp, notes, stage changes, system events) | occurred_at, type, direction, subject, body_preview, related_type, related_id, actor_id, source_table, source_id, metadata jsonb | Partitioned by `occurred_at` month; PK (id, occurred_at) | (tenant_id, related_type, related_id, occurred_at DESC) | Append-mostly; source of the timeline view; the repo's `LeadActivity` generalises to this |
| `calls` | Call details | activity_id, provider, provider_call_id, from/to, duration_s, recording_url (object key), disposition, outcome | — | UNIQUE (tenant_id, provider, provider_call_id) | Recording consent flag |
| `meetings` | Calendar-synced events | activity_id, calendar_connection_id, external_event_id, starts_at, ends_at, attendees jsonb | — | UNIQUE (tenant_id, calendar_connection_id, external_event_id) | Sync via syncToken/delta |
| `notes` | Rich-text notes | body (sanitised HTML/markdown), related_type, related_id, is_pinned | — | (tenant_id, related_type, related_id) | Soft delete; audited; the repo's `LeadComment` maps here with @mentions |
| `attachments` | File metadata | object_key, file_name, content_type, size_bytes, sha256, scan_status, related_type, related_id | — | (tenant_id, related_type, related_id) | Soft delete; blob purge job |
| `conversations` | A thread per channel + contact | channel (whatsapp/email/sms/instagram/messenger), channel_account_id, contact_id, lead_id, status (open/pending/closed), assignee_id, last_message_at, window_expires_at | — | (tenant_id, assignee_id, status, last_message_at DESC); UNIQUE (tenant_id, channel_account_id, external_thread_key) | Powers the inbox |
| `messages` (CommunicationLogs) | Every inbound/outbound message | conversation_id, direction, provider, provider_message_id, template_id, body, media jsonb, status (queued/sent/delivered/read/failed), error_code, cost_amount, cost_currency, sent_at | Partitioned by month | UNIQUE (tenant_id, provider, provider_message_id, sent_at); (tenant_id, conversation_id, sent_at) | Status updates from webhooks; the repo's `Message` table generalises to this |
| `message_templates` | Approved WhatsApp/SMS(DLT)/email templates | channel, name, language, category, body, variables jsonb, provider_template_id, dlt_template_id, approval_status | — | UNIQUE (tenant_id, channel, name, language) | Versioned |
| `channel_accounts` | Connected numbers, mailboxes, pages | channel, display, provider, external_id (phone_number_id, waba_id, page_id), credentials_ref, status | — | UNIQUE (tenant_id, channel, external_id) | Repo `WhatsAppAccount` generalises here |
| `email_sequences` / `sequence_enrollments` | Cadences | steps jsonb; enrollment: contact_id, current_step, next_run_at, status | — | (tenant_id, status, next_run_at) | Stop on reply |
| `campaigns` | Marketing campaigns and attribution | name, type, channel, status, budget, starts_at, ends_at, utm jsonb, external_ids jsonb (Meta/Google campaign ids) | — | UNIQUE (tenant_id, name) | Archive |
| `campaign_members` | Lead/contact ↔ campaign | campaign_id, member_type, member_id, status, first_touch_at | — | UNIQUE (campaign_id, member_type, member_id) | Attribution source |
| `forms` / `form_submissions` | Web-to-lead | form: fields jsonb, captcha, consent text, routing rule; submission: payload jsonb, ip_hash, user_agent, created_lead_id, spam_score | — | (tenant_id, form_id, created_at) | Submission retained as evidence of consent |
| `notifications` | In-app notifications | recipient_id, type, title, body, link, related_type, related_id, read_at | Partition or TTL purge after 90 days | (tenant_id, recipient_id, read_at NULLS FIRST, created_at DESC) | Hard delete after retention |

**Customisation, automation, integration and platform**

| Table | Purpose | Key columns | Indexes / unique | Notes |
|---|---|---|---|---|
| `object_definitions` | Custom objects (Phase 5+) | api_name, label, plural_label, icon, is_custom | UNIQUE (tenant_id, api_name) | Standard objects also registered for metadata |
| `field_definitions` (CustomFields) | Field metadata for standard and custom fields | object_type, api_name, label, data_type (text, number, currency, date, datetime, picklist, multi_picklist, lookup, boolean, email, phone, url, formula), options jsonb, required, unique, default, help_text, is_indexed, sort, section | UNIQUE (tenant_id, object_type, api_name) | Drives forms, validation, filters and FLS |
| `custom_records` | Rows of custom objects | object_definition_id, name, owner_id, data jsonb | (tenant_id, object_definition_id, created_at); GIN data | Same RLS and sharing as standard records |
| `record_relations` | Custom lookups/many-to-many | from_type, from_id, to_type, to_id, relation_def_id | (tenant_id, from_type, from_id); (tenant_id, to_type, to_id) | Avoids dynamic FKs |
| `saved_views` | List view definitions | object_type, name, owner_id, visibility, filter jsonb (AST), columns jsonb, sort jsonb | (tenant_id, object_type, owner_id) | Same filter AST as reports and workflows |
| `assignment_rules` | Lead routing | object_type, priority, condition jsonb, strategy (round_robin/load_balanced/territory/specific), target team/users, cap_per_day, respect_working_hours | (tenant_id, object_type, priority) | Pointer kept in `assignment_state` |
| `assignment_state` | Round-robin cursor | rule_id, last_user_id, counters jsonb | PK rule_id | Updated with `SELECT … FOR UPDATE` |
| `sla_policies` | Follow-up SLAs | object_type, condition jsonb, first_response_minutes, business_hours_id, escalation jsonb | — | Feeds workflow timers |
| `workflow_definitions` (WorkflowDefinitions) | Workflow identity | name, object_type, trigger_type, status (draft/active/paused), active_version_id | UNIQUE (tenant_id, name) | — |
| `workflow_versions` | Immutable published graph | definition_id, version_no, graph jsonb, published_by, published_at | UNIQUE (definition_id, version_no) | Runs pin a version |
| `workflow_runs` (WorkflowExecutions) | One execution | version_id, trigger_event_id, record_type, record_id, status, depth, started_at, finished_at, error | UNIQUE (version_id, trigger_event_id); (tenant_id, status, started_at) | Idempotent start |
| `workflow_step_runs` (WorkflowActions log) | One action/step attempt | run_id, node_id, action_type, attempt, status, input jsonb, output jsonb, error, started_at, finished_at | Partitioned monthly; (tenant_id, run_id) | Execution log UI |
| `workflow_timers` | Durable waits | run_id, node_id, fire_at, status | (status, fire_at) partial WHERE status='pending' | Claimed with SKIP LOCKED |
| `workflow_dead_letters` | Exhausted steps | run_id, step_run_id, reason, payload, resolved_at | (tenant_id, resolved_at) | Manual replay |
| `workflow_enrollments` | Re-enrolment control | definition_id, record_id, last_enrolled_at, count | UNIQUE (definition_id, record_id) | Loop prevention |
| `integration_connections` | OAuth/API connections per provider | provider, account_ref, scopes, access_token_enc, refresh_token_enc, expires_at, sync_cursor jsonb, watch_expires_at, status, last_error | UNIQUE (tenant_id, provider, account_ref) | Renewal scheduler reads `watch_expires_at` |
| `inbound_webhook_events` | Durable inbox (generalises the repo's WhatsApp inbox) | provider, provider_event_id, signature_valid, headers jsonb, payload jsonb, received_at, processed_at, attempts, error | UNIQUE (provider, provider_event_id) | Tenant resolved during processing, so tenant_id is nullable until resolved; isolate via platform role |
| `webhook_endpoints` (WebhookSubscriptions) | Outbound subscriptions | url, secret_enc, event_types text[], status, failure_count, disabled_at | (tenant_id, status) | 410 → disable |
| `webhook_deliveries` / `webhook_attempts` | Delivery log | endpoint_id, event_id, attempt, status_code, response_snippet, duration_ms, next_attempt_at | Partitioned monthly; (status, next_attempt_at) | Replay UI |
| `outbox_messages` | Transactional outbox | tenant_id, type, payload jsonb, available_at, locked_until, lock_owner, attempts, processed_at | Partial index on (available_at) WHERE processed_at IS NULL | Purge processed after 7 days |
| `idempotency_keys` | API idempotency | tenant_id, key, request_hash, status_code, response jsonb, expires_at | UNIQUE (tenant_id, key) | 24 h TTL |
| `audit_log` (AuditLogs) | Append-only security and data audit | tenant_id, actor_type, actor_id, action, entity_type, entity_id, changes jsonb, ip, user_agent, correlation_id, occurred_at | Partitioned monthly; (tenant_id, entity_type, entity_id, occurred_at); (tenant_id, actor_id, occurred_at) | App role INSERT/SELECT only |
| `data_exports` / `data_imports` | Bulk jobs | type, status, file_key, mapping jsonb, row_counts, error_file_key | (tenant_id, created_at) | Dedupe preview before commit |
| `usage_counters` | Plan limits and metering | tenant_id, metric, period, value | UNIQUE (tenant_id, metric, period) | Feeds billing |

### 8.3 DDL for the core tables

```sql
CREATE SCHEMA IF NOT EXISTS crm;

CREATE TABLE tenants (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  name             text NOT NULL,
  slug             text NOT NULL UNIQUE,
  plan             text NOT NULL DEFAULT 'starter',
  status           text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','closed')),
  default_currency char(3) NOT NULL DEFAULT 'INR',
  timezone         text NOT NULL DEFAULT 'Asia/Kolkata',
  settings         jsonb NOT NULL DEFAULT '{}',
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE crm.leads (
  id                 uuid NOT NULL DEFAULT uuidv7(),
  tenant_id          uuid NOT NULL REFERENCES tenants(id),
  first_name         text,
  last_name          text,
  company_name       text,
  email              citext,
  phone_e164         text,
  source             text NOT NULL DEFAULT 'manual',
  source_detail      jsonb NOT NULL DEFAULT '{}',   -- utm_*, form_id, meta_lead_id, gclid
  status             text NOT NULL DEFAULT 'new',
  score              int  NOT NULL DEFAULT 0,
  owner_id           uuid,
  team_id            uuid,
  next_follow_up_at  timestamptz,
  last_activity_at   timestamptz,
  converted_at       timestamptz,
  converted_deal_id  uuid,
  custom             jsonb NOT NULL DEFAULT '{}',
  search             tsvector GENERATED ALWAYS AS (
                       to_tsvector('simple', coalesce(first_name,'') || ' ' || coalesce(last_name,'') || ' ' ||
                                             coalesce(company_name,'') || ' ' || coalesce(email::text,''))) STORED,
  version            int NOT NULL DEFAULT 1,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  deleted_at         timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id)
);
CREATE INDEX leads_owner_status ON crm.leads (tenant_id, owner_id, status) WHERE deleted_at IS NULL;
CREATE INDEX leads_created      ON crm.leads (tenant_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX leads_email        ON crm.leads (tenant_id, email) WHERE email IS NOT NULL;
CREATE INDEX leads_phone        ON crm.leads (tenant_id, phone_e164) WHERE phone_e164 IS NOT NULL;
CREATE INDEX leads_followup     ON crm.leads (tenant_id, next_follow_up_at) WHERE deleted_at IS NULL AND converted_at IS NULL;
CREATE INDEX leads_search       ON crm.leads USING gin (search);
CREATE INDEX leads_name_trgm    ON crm.leads USING gin ((coalesce(first_name,'') || ' ' || coalesce(last_name,'')) gin_trgm_ops);
CREATE INDEX leads_custom       ON crm.leads USING gin (custom jsonb_path_ops);

CREATE TABLE crm.pipelines (
  id         uuid PRIMARY KEY DEFAULT uuidv7(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id),
  name       text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, name)
);

CREATE TABLE crm.pipeline_stages (
  id           uuid PRIMARY KEY DEFAULT uuidv7(),
  tenant_id    uuid NOT NULL,
  pipeline_id  uuid NOT NULL,
  name         text NOT NULL,
  sort         int  NOT NULL,
  probability  numeric(5,2) NOT NULL DEFAULT 0 CHECK (probability BETWEEN 0 AND 100),
  stage_type   text NOT NULL DEFAULT 'open' CHECK (stage_type IN ('open','won','lost')),
  rotting_days int,
  UNIQUE (tenant_id, id),
  UNIQUE (pipeline_id, sort) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (tenant_id, pipeline_id) REFERENCES crm.pipelines (tenant_id, id)
);

CREATE TABLE crm.deals (
  id                  uuid PRIMARY KEY DEFAULT uuidv7(),
  tenant_id           uuid NOT NULL,
  name                text NOT NULL,
  account_id          uuid,
  primary_contact_id  uuid,
  pipeline_id         uuid NOT NULL,
  stage_id            uuid NOT NULL,
  amount              numeric(18,2),
  currency            char(3) NOT NULL DEFAULT 'INR',
  expected_close_date date,
  owner_id            uuid,
  stage_entered_at    timestamptz NOT NULL DEFAULT now(),
  won_at              timestamptz,
  lost_at             timestamptz,
  lost_reason_id      uuid,
  custom              jsonb NOT NULL DEFAULT '{}',
  version             int NOT NULL DEFAULT 1,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, pipeline_id) REFERENCES crm.pipelines (tenant_id, id),
  FOREIGN KEY (tenant_id, stage_id)    REFERENCES crm.pipeline_stages (tenant_id, id)
);
CREATE INDEX deals_board  ON crm.deals (tenant_id, pipeline_id, stage_id) WHERE deleted_at IS NULL;
CREATE INDEX deals_owner  ON crm.deals (tenant_id, owner_id, expected_close_date) WHERE deleted_at IS NULL;

CREATE TABLE crm.deal_stage_history (
  id                    uuid PRIMARY KEY DEFAULT uuidv7(),
  tenant_id             uuid NOT NULL,
  deal_id               uuid NOT NULL,
  from_stage_id         uuid,
  to_stage_id           uuid NOT NULL,
  amount_at_change      numeric(18,2),
  probability_at_change numeric(5,2),
  changed_by            uuid,
  changed_at            timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, deal_id) REFERENCES crm.deals (tenant_id, id)
);
CREATE INDEX dsh_deal  ON crm.deal_stage_history (tenant_id, deal_id, changed_at);
CREATE INDEX dsh_stage ON crm.deal_stage_history (tenant_id, to_stage_id, changed_at);

CREATE TABLE crm.activities (
  id            uuid NOT NULL DEFAULT uuidv7(),
  tenant_id     uuid NOT NULL,
  occurred_at   timestamptz NOT NULL,
  type          text NOT NULL,          -- call, meeting, email, whatsapp, sms, note, stage_change, system
  direction     text,                   -- inbound, outbound
  subject       text,
  body_preview  text,
  related_type  text NOT NULL,          -- lead, contact, account, deal
  related_id    uuid NOT NULL,
  actor_id      uuid,
  source_table  text,
  source_id     uuid,
  metadata      jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);
CREATE INDEX activities_timeline ON crm.activities (tenant_id, related_type, related_id, occurred_at DESC);

CREATE TABLE field_definitions (
  id           uuid PRIMARY KEY DEFAULT uuidv7(),
  tenant_id    uuid NOT NULL,
  object_type  text NOT NULL,
  api_name     text NOT NULL CHECK (api_name ~ '^[a-z][a-z0-9_]{1,62}$'),
  label        text NOT NULL,
  data_type    text NOT NULL,
  options      jsonb NOT NULL DEFAULT '{}',   -- picklist values, lookup target, precision, formula
  is_required  boolean NOT NULL DEFAULT false,
  is_unique    boolean NOT NULL DEFAULT false,
  is_indexed   boolean NOT NULL DEFAULT false,
  sort         int NOT NULL DEFAULT 0,
  UNIQUE (tenant_id, object_type, api_name)
);

CREATE TABLE outbox_messages (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id    uuid,
  type         text NOT NULL,
  payload      jsonb NOT NULL,
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  lock_owner   text,
  attempts     int NOT NULL DEFAULT 0,
  processed_at timestamptz
);
CREATE INDEX outbox_pending ON outbox_messages (available_at) WHERE processed_at IS NULL;

CREATE TABLE audit_log (
  id             uuid NOT NULL DEFAULT uuidv7(),
  tenant_id      uuid NOT NULL,
  occurred_at    timestamptz NOT NULL DEFAULT now(),
  actor_type     text NOT NULL,         -- user, api_key, workflow, system
  actor_id       uuid,
  action         text NOT NULL,         -- create, update, delete, login, export, permission_change
  entity_type    text,
  entity_id      uuid,
  changes        jsonb,                 -- {"field": [old, new]}
  ip             inet,
  correlation_id text,
  PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);
REVOKE UPDATE, DELETE ON audit_log FROM crm_app;

-- RLS applied uniformly (generated by a migration helper for every tenant-owned table)
ALTER TABLE crm.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.leads FORCE  ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON crm.leads
  USING      (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
```

Two details matter for RLS performance: keep `tenant_id` the leading column of indexes so the policy predicate uses them, and remember that RLS policies on partitioned tables apply through the parent [INF].

### 8.4 Soft delete, history and audit matrix

| Class of table | Soft delete | Field history | Audit log | Retention |
|---|---|---|---|---|
| Business records (leads, contacts, accounts, deals, tasks, notes, attachments, custom_records) | Yes, 30-day recycle bin | Tracked fields only (configurable per object, Salesforce allows 20 per object by default per the notes) | Create/update/delete/merge/convert/export | Life of tenant |
| Configuration (pipelines, stages, fields, roles, permissions, workflows, assignment rules) | Archive flag | Version tables (workflows) or audit | Every change | Life of tenant |
| Append-only facts (deal_stage_history, activities, messages, audit_log, workflow_step_runs) | No | Not applicable | Not applicable (they are the record) | Plan-based; partitions detached and archived |
| Operational queues (outbox, inbound webhooks, webhook attempts, idempotency keys, notifications) | No | No | No | 7–90 days, purge by partition drop or TTL job |
| Identity (users, memberships, API keys, tokens) | Deactivate | No | Every change and login | Legal minimum |

### 8.5 Custom field strategy

| Option | How it works | Pros | Cons | Verdict |
|---|---|---|---|---|
| **jsonb column + field_definitions** | `custom jsonb` on each object, metadata in `field_definitions`, validated in the app, GIN `jsonb_path_ops` index for containment, per-tenant partial expression indexes for hot fields | One row per record, no joins, flexible types, natural JSON API, PostgreSQL-native indexing | Type safety in app layer; sorting/range filters need expression indexes; index budget per tenant | **Recommended** |
| EAV (`custom_field_values(record_id, field_id, value_text, value_num, value_date)`) | One row per value | Strong per-type columns, easy per-field indexing | Many joins for list views, pivoting is slow, row explosion | Reject for primary storage; acceptable for reporting extracts |
| Flex columns (`custom_text_01…`, `custom_num_01…`) | Fixed pre-allocated typed columns mapped by metadata | Fast, typed, indexable | Hard caps, wasted width, migrations to extend | Reject, though Salesforce's model shows the pattern works at scale |
| DDL per tenant (`ALTER TABLE ADD COLUMN`) | Real columns | Native performance | Schema divergence, locks, catastrophic at thousands of tenants; Microsoft lists column-level tenant customisation as an antipattern | Reject |
| Hybrid | jsonb for storage, promoted typed "indexed fields" via generated columns for a few hot fields | Best of both | More complexity | Phase 5+ if needed |

**How Salesforce does it.** Salesforce stores all custom-object data in a single `MT_Data` table with roughly 500 untyped `Value0…ValueN` flex columns (string storage, with typed conversion governed by `MT_Fields` metadata), uses `MT_Indexes` and `MT_Unique_Indexes` pivot tables to provide typed indexing, and resolves relationships through `MT_Relationships` [VOD for the design; the "500 flex columns" figure comes from the 2008 whitepaper and was not re-verified] ([Salesforce multitenant architecture](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)). That design exists because Salesforce cannot run DDL per tenant across hundreds of thousands of orgs. PostgreSQL's jsonb plus GIN and expression indexes gives a smaller SaaS the same "no DDL per tenant" property with far less machinery.

Rules that keep the jsonb approach healthy [REC]:

1. `api_name` is immutable once created; labels can change. Keys in `custom` are `api_name`s.
2. Validate writes against `field_definitions` (type, required, picklist membership, uniqueness via a partial unique expression index when `is_unique`).
3. Provide each tenant an "indexed field" budget (about 10 per object) implemented as partial expression indexes, for example `CREATE INDEX CONCURRENTLY … ON crm.leads (((custom->>'city'))) WHERE tenant_id = '…'`, created by a background job.
4. Store numbers and dates in canonical JSON forms (ISO-8601, numeric) so `(custom->>'x')::numeric` casts are safe; the filter DSL compiles to typed casts from the field definition.
5. Deleting a field definition schedules a background job to strip the key from rows in batches.
6. Custom objects use `custom_records` with the same rules and `record_relations` for lookups.

---

## Part 9. Integrations

Each integration below gives the connection method, APIs, authentication, webhooks, sync approach, error handling, limits, cost model and complexity. Facts carry the evidence labels from Part 1; the "Recommendation" rows are [REC]. All provider integrations share one runtime: a connection registry (`integration_connections`) with encrypted tokens and sync cursors, a durable inbound inbox (`inbound_webhook_events`, unique on provider event id), signature verification on the raw body with constant-time comparison, a renewal scheduler for watches and subscriptions, and outbound calls through Polly v8 resilience pipelines (retry with jitter honouring `Retry-After`, circuit breaker, timeout) [REC].

### 9.1 What changed in 2025–2026 (read this first)

| Date | Change | Impact on the CRM | Source |
|---|---|---|---|
| 1 Jul 2025 | WhatsApp moved to **per-delivered-message pricing**; utility messages inside the service window became free | Cost model per message, not per conversation | [VOD] [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing) |
| 28 Jul 2025 | **Intuit App Partner Program**: Builder free with 500k CorePlus credits/month (hard cap), Silver $300/month for 1M | QuickBooks read-heavy sync now has a metered cost | [VOD] [Intuit FAQ](https://developer.intuit.com/app/developer/qbo/docs/get-started/partner-faq) |
| Oct 2025 | WhatsApp messaging limits became **per business portfolio**; Google Ads **Explorer** access level (2,880 ops/day) introduced | Limits shared across a tenant's numbers; faster Google Ads start | [VOD] [Messaging limits](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits); [Explorer blog](https://developers.google.com/ads/blog/posts/2025/10/explorer-access-is-now-available-for) |
| 23 Oct 2025 | WhatsApp **On-Premises API sunset**; Cloud API is the only option | Build only on Cloud API | [VOD] [On-Prem sunset](https://developers.facebook.com/docs/whatsapp/on-premises/sunset) |
| Nov 2025 | India **DPDP Rules notified**; TRAI direction on **pre-tagging SMS template variables** (18 Nov 2025) | Consent records per submission; SMS template variable types | [DNR] [MeitY](https://www.meity.gov.in/data-protection-framework); [VOD] [TRAI 18-11-2025](https://trai.gov.in/sites/default/files/2025-11/Directions_18112025_0.PDF) |
| 1 Jan 2026 | WhatsApp INR billing launched for India-based businesses; India marketing rate reported at ₹0.8631 (up from ₹0.7846) | Tenant cost meter in INR | [VOD] [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing); [3P] [MyOperator](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026) |
| 2 Mar 2026 | **Xero tiered developer pricing** (Starter 5 connections free … Enterprise); App Store billing retired by 30 Jun 2026 | Plan tier choice depends on connected-org count | [VOD] [Xero pricing](https://developer.xero.com/pricing) |
| 1 Jun 2026 | WhatsApp **Currency Migration API** available | Automate tenants' move to INR | [VOD] [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing) |
| 1 Jul 2026 | **Meta Business Agent** message category at $2.00 per 1M tokens; Razorpay 90-day fee waiver for new accounts (capped ₹5 lakh GMV) | AI-agent messages are separately charged | [VOD] [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing); [VOD] [Razorpay](https://razorpay.com/blog/razorpay-payment-gateway-pricing-explained/) |
| 21 Jul 2026 | **Amazon SES pricing plans** (Essentials/Pro/Enterprise) default for new accounts | Choose à-la-carte explicitly if cheaper | [VOD] [SES what's new](https://aws.amazon.com/about-aws/whats-new/2026/07/amazon-ses-pricing-plans/) |
| 1 Oct 2026 | WhatsApp service messages: **1,000 free per number per month**, then charged; **utility-in-window charges resumed** | Track free allowance per number | [VOD] [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing) |
| 31 Dec 2026 → 1 Jan 2027 | India WABAs **must bill in INR**; Meta **stops delivering** from non-INR accounts of those businesses from 1 Jan 2027 | Onboarding check: reject or warn on USD WABAs | [VOD] [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing) |
| 13 Oct 2027 | Marketing messages via Cloud API **sunset**; replacement is the **Marketing Messages API** (about 2 weeks of work per Meta) | Route marketing templates through a category-aware sender | [VOD] [Meta blog 21 Oct 2026](https://developers.facebook.com/blog/post/2026/10/21/sunsetting-marketing-messages-on-the-cloud-api/) |

### 9.2 Integration summary matrix

| Integration | Method | Auth | Real-time signal | Cost to the CRM vendor | Complexity | Phase |
|---|---|---|---|---|---|---|
| WhatsApp Business Platform | Cloud API (Graph REST) + Business Management API; Embedded Signup as Tech Provider | System-user tokens per tenant via Embedded Signup | `whatsapp_business_account` webhook (`messages`, `statuses`, template updates), `X-Hub-Signature-256` | API free; tenant pays Meta per delivered template message | Medium–High (verification, App Review) | 2 (MVP for India) |
| Facebook Lead Ads | Page `leadgen` webhook + Graph fetch `/{leadgen_id}`; backfill `/{form_id}/leads` | Facebook Login for Business; long-lived Page token | `leadgen` webhook | Free | Medium | 2 |
| Instagram | Instagram API with Instagram Login (DMs, comments, mentions); lead forms via Lead Ads | `instagram_business_*` scopes | Meta webhooks | Free | Medium–High | 3 |
| Meta Ads insights + Conversions API for CRM | Marketing API Insights (async); CAPI events keyed on `lead_id` | `ads_read`, `ads_management` advanced access | — (push events out) | Free | Medium | 3 |
| Google Ads | Lead form webhook; Google Ads API for offline conversions (GCLID, enhanced conversions) | `google_key` on webhook; OAuth `adwords` scope + developer token (MCC) | Lead form webhook | Free | Medium–High | 3 |
| Google Forms | Apps Script `onFormSubmit` → CRM webhook (simple); or Forms API watch → Pub/Sub → `responses.list` | Script owner's auth; OAuth for API route | Pub/Sub notification (no data) | Free | Low (script) / Medium (API) | 2 (script) |
| Website forms | Hosted page, embeddable widget, `POST /api/public/forms/{formKey}` | Form key + CAPTCHA | Direct | Free (CAPTCHA free tiers) | Low–Medium | 1 |
| Email | Microsoft Graph Mail + IMAP/SMTP first; Gmail send-only; full Gmail sync later; ESP (SES etc.) for bulk | OAuth (Graph, Google); app passwords for IMAP | Graph subscriptions; Gmail `users.watch` → Pub/Sub | APIs free; Gmail restricted scopes require annual CASA; ESP per-message | Medium–High | 2–3 |
| SMS | India DLT aggregators (MSG91, Gupshup, Exotel, Kaleyra); Twilio for international | API keys (BYO per tenant) | Delivery-report webhooks | Per SMS (tenant's account) | Medium (DLT ops) | 3 |
| Telephony | Exotel / Knowlarity / Ozonetel click-to-call (India); Twilio Voice (international); Aircall / RingCentral connectors | API key/token; OAuth (Aircall partners, RingCentral) | Call status webhooks with recording URL | Per minute (tenant's account) | Medium | 3 |
| Payments | Razorpay (India), Stripe (international), PayPal | Partner OAuth / Connect; API keys | Signed payment webhooks | Per transaction (tenant) | Medium | 4 |
| Accounting | Zoho Books, Xero, QuickBooks Online (non-India), Tally via local agent | OAuth; Tally local XML over HTTP | QBO/Xero signed webhooks; Tally none | Xero/Intuit tiered developer pricing | Low–Medium; Tally High | 4–5 |
| Calendar | Google `events.watch` + `syncToken`; Graph subscriptions + `calendarView/delta`; ICS/CalDAV | OAuth (sensitive scopes, no CASA) | Push pings without payload | Free | Medium | 3 |
| Other CRMs (migration) | CSV mapper baseline; Salesforce Bulk API 2.0, HubSpot exports, Zoho Bulk Read, Pipedrive v2 | OAuth into source | — | Free (source plan limits apply) | Medium per source | 2 (CSV), 5 (connectors) |
| Integration platforms | Public REST API + Standard Webhooks; Zapier/Make/n8n apps | API keys / OAuth2 | REST hooks | Free to publish (review required) | Medium | 4 |

### 9.3 WhatsApp Business Platform

| Aspect | Details | Label |
|---|---|---|
| APIs | Cloud API `POST /{phone-number-id}/messages`; Business Management API for WABA, numbers and templates (`/{waba-id}/message_templates`) | [DNR] ([Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api)) |
| Multi-tenant route | Become a **Tech Provider**: Meta business verification, App Review advanced access for `whatsapp_business_management` and `whatsapp_business_messaging`, Embedded Signup. Exchange the code from Embedded Signup for a **business integration system user token**. Each tenant's WABA has its own payment method, so tenants pay Meta directly. Solution Partners (BSPs) can extend credit and bill clients | [VOD]/[DNR] ([Solution providers](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/overview/); [Tech Provider](https://developers.facebook.com/docs/whatsapp/solution-providers/get-started-for-tech-providers)) |
| Webhooks | GET verification handshake (`hub.mode`, `hub.verify_token`, `hub.challenge`); POST signed with `X-Hub-Signature-256` (HMAC-SHA256 of raw body with the App Secret); retried for up to 36 hours; **no ordering guarantee, duplicates possible** | [DNR] ([Webhooks](https://developers.facebook.com/docs/graph-api/webhooks/getting-started)) |
| Templates and window | Templates must be approved; categories Marketing, Utility, Authentication; Meta can re-categorise (`message_template_status_update` webhook). Free-form messages only within 24 h of the user's last message; opt-in required for business-initiated messages | [DNR] ([Templates](https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates); [Opt-in](https://developers.facebook.com/docs/whatsapp/overview/getting-opt-in)) |
| Pricing | Per delivered template message by category × country; user-initiated messages free; from 1 Oct 2026, 1,000 free service messages per number per month; Click-to-WhatsApp Free Entry Point window up to 7 days | [VOD] ([Pricing](https://developers.facebook.com/docs/whatsapp/pricing)) |
| India rates (ex-GST) | Marketing ₹0.8631, utility/authentication about ₹0.115 (third-party, verify on Meta rate card). AiSensy quotes ₹1.09 / ₹0.145, likely including markup: **conflict** | [3P] |
| Limits | Messaging limit per business portfolio: 2,000 / 10,000 / 100,000 / unlimited unique users per rolling 24 h; new portfolios reportedly start at 250 [3P, sources differ]. Throughput 80 messages/second per number by default, up to 1,000 | [VOD]/[DNR] |
| Errors | Template paused or rejected; 24 h window closed (send template instead); quality rating drops; number flagged | [REC] handle via status webhooks |
| Recommendation | Category-aware send router (service vs utility vs marketing, ready for MM API in 2027); per-tenant cost meter tracking the 1,000 free service messages; INR WABA check during onboarding; dedupe inbound by message id; inbox with 24 h window countdown; template library synced from Meta | [REC] |

### 9.4 Meta Lead Ads, Instagram and Conversions API

| Aspect | Facebook Lead Ads | Instagram | Meta Ads insights / CAPI for CRM |
|---|---|---|---|
| Method | `leadgen` webhook carries `leadgen_id`, `form_id`, `ad_id`, `adgroup_id`, `page_id`; fetch the lead with a long-lived Page token; install app with `POST /{page-id}/subscribed_apps?subscribed_fields=leadgen` | Instagram API with Instagram Login (no Facebook Page needed) or Messenger Platform route | Insights via `/act_{id}/insights` (async for large ranges); CAPI offline events for each lead stage |
| Permissions | `ads_management`, `leads_retrieval`, `pages_show_list`, `pages_read_engagement`, `pages_manage_ads`, `pages_manage_metadata` (webhooks); CRM must be granted in Leads Access Manager | `instagram_business_basic`, `instagram_business_manage_messages`, `instagram_business_manage_comments`; Business/Creator accounts only | `ads_read`, `ads_management` advanced access; Marketing API Standard Access |
| Windows and limits | Rate limit **200 × 24 × leads created in the past 90 days** calls per Page per 24 h; pings "can take a few minutes"; leads retrievable for 90 days [DNR, not re-confirmed in 2026] | 24 h messaging window; `HUMAN_AGENT` tag allows replies within **7 days** | Business Use Case rate limits per ad account (`X-Business-Use-Case-Usage` header) |
| Key detail | Custom disclaimer responses arrive in `custom_disclaimer_responses`, not `field_data` | API-delivered messages are not marked read until a reply is sent | `lead_id` (15–17 digits) is the top match key; send every stage change with `action_source: "system_generated"`; hash email/phone; offline events need a dataset |
| Differentiator | HubSpot's native Lead Sync and Zoho's Social integration **do not store the Meta Lead ID**, so they cannot feed CAPI for CRM natively | — | Meta publishes an "Integrate as a Platform" guide for CRM vendors |
| Cost | Free | Free | Free |
| Sources | [VOD] [Retrieving leads](https://developers.facebook.com/docs/marketing-api/guides/lead-ads/retrieving) | [VOD] [IG messaging](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api) | [VOD] [CAPI for CRM](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration); [Lead ID](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration/how-to-find-the-lead-id) |

**Recommendation [REC]:** store `meta_lead_id`, `form_id`, `ad_id` and `campaign_id` in `leads.source_detail` from day one and emit a CAPI event on each lead status and deal stage change. This closes the loop that HubSpot and Zoho leave open and directly improves tenants' ad spend.

### 9.5 Google Ads and Google Forms

| Aspect | Google Ads | Google Forms |
|---|---|---|
| Method | Lead form webhook (payload includes `lead_id`, `form_id`, `campaign_id`, `gcl_id`, `google_key`, `is_test`, `user_column_data[]`); Google Ads API for offline conversion upload (`UploadClickConversions` with GCLID) and enhanced conversions for leads (hashed email/phone) | (a) Apps Script installable `onFormSubmit` trigger posting to a CRM webhook; (b) Forms API watch → Cloud Pub/Sub → `forms.responses.list` |
| Auth | Validate `google_key`; API needs a developer token tied to a manager (MCC) account, `developer-token` and `login-customer-id` headers, OAuth `adwords` scope with app verification | Script runs as the form owner; API route needs OAuth (scope classification to verify) |
| Limits | Explorer 2,880 ops/day; Basic 15,000; Standard unlimited; GCLID conversions within 90 days of click | Watches expire after 7 days (`watches.renew()`), notification at most once per 30 s per watch, no response data in notification; Apps Script URL fetch quota 20,000/day (consumer) |
| Errors | Ignore unknown fields; treat `is_test` leads separately | Watch becomes `SUSPENDED` after persistent failures or revoked access |
| Cost | Free | Free |
| Complexity | Medium–High | Low (script) / Medium (API) |
| Sources | [VOD] [Access levels](https://developers.google.com/google-ads/api/docs/api-policy/access-levels); [Webhook implementation](https://developers.google.com/google-ads/webhook/docs/implementation); [DNR] [Upload clicks](https://developers.google.com/google-ads/api/docs/conversions/upload-clicks) | [VOD] [Forms push notifications](https://developers.google.com/workspace/forms/api/guides/push-notifications); [DNR] [Apps Script triggers](https://developers.google.com/apps-script/guides/triggers/installable) |

**Recommendation [REC]:** for Google Forms, ship a copy-paste Apps Script snippet per form (each with its own form key) in Phase 2; it avoids Pub/Sub, watch renewal and OAuth verification. Capture GCLID on website forms from the start so offline conversion upload is possible later.

### 9.6 Website forms

| Aspect | Details |
|---|---|
| Delivery | Hosted form page, embeddable script/iframe widget, raw `POST /api/public/forms/{formKey}` |
| Anti-spam | Cloudflare Turnstile (free; server-side `siteverify`; token valid 300 s, single use), reCAPTCHA v3 (score 0.0–1.0; about 10,000 assessments/month free after the move to Google Cloud, verify), hCaptcha (free tier); honeypot field; per-IP and per-form rate limiting with ASP.NET Core rate limiter; strict CORS on JSON endpoint [DNR] ([Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/); [reCAPTCHA](https://developers.google.com/recaptcha/docs/v3)) |
| Attribution | Capture UTM parameters, GCLID, FBCLID, referrer and landing page into `source_detail` |
| Consent | DPDP Act 2023 and Rules (Nov 2025) require free, specific, informed consent with notice: store consent timestamp, notice version and purpose per submission [DNR] ([MeitY](https://www.meity.gov.in/data-protection-framework)) |
| Processing | Accept fast (202), write `form_submissions`, then create or dedupe the lead and run assignment via outbox [REC] |

### 9.7 Email

| Aspect | Gmail API | Microsoft Graph Mail | IMAP/SMTP | Transactional / bulk ESP |
|---|---|---|---|---|
| Sync | `users.watch` → Pub/Sub; renew at least every 7 days (daily recommended); `users.history.list(startHistoryId)`; 404 → full sync | Subscriptions max 10,080 min (1,440 with resource data); `validationToken` echo within 10 s; `clientState`; lifecycle notifications; `messages/delta` | Polling; XOAUTH2 for Google/Microsoft; app passwords still viable for Zoho Mail and cPanel mailboxes | SES events via SNS/EventBridge; SendGrid signed Event Webhook; Postmark webhooks and message streams; Mailgun HMAC webhooks |
| Limits | 1.2 billion quota units/day per project; 15,000 units per user per minute | 10,000 requests per 10 min per app per mailbox; 429 with `Retry-After` | Provider-specific | SES à-la-carte $0.10 per 1,000 emails; new plans from Jul 2026 |
| Compliance | **Restricted scopes (`gmail.readonly`, `gmail.modify`) need verification plus an annual CASA assessment**; `gmail.send` is sensitive (no CASA). Cost estimate "$10k+" is from a forum post, unverified | Publisher Verification for multi-tenant Entra apps | — | Gmail/Yahoo bulk sender rules since Feb 2024: SPF + DKIM + DMARC alignment, one-click unsubscribe (RFC 8058) honoured within 2 days, spam rate below 0.3% |
| Sources | [VOD] [Restricted scopes](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification); [DNR] [Gmail push](https://developers.google.com/gmail/api/guides/push) | [VOD] [Graph subscription](https://learn.microsoft.com/en-us/graph/api/resources/subscription?view=graph-rest-1.0) | [DNR] [Google less secure apps](https://support.google.com/accounts/answer/6010255) | [VOD] [SES pricing](https://aws.amazon.com/ses/pricing/); [DNR] [Gmail sender guidelines](https://support.google.com/a/answer/81126) |

**Recommendation [REC]:** MVP email is Microsoft Graph sync, generic IMAP/SMTP and Gmail send-only; full Gmail two-way sync waits until the business can afford annual CASA. Track opens as a weak signal only, because Apple Mail Privacy Protection pre-fetches images and inflates open rates ([Apple MPP](https://support.apple.com/guide/iphone/use-mail-privacy-protection-iphf084865c7/ios)); prioritise clicks and replies.

### 9.8 SMS, including India DLT

| Aspect | Details |
|---|---|
| Regulation | Commercial SMS to Indian numbers needs **TRAI DLT**: register as Principal Entity (PE), register 6-character headers per category, register content templates; PE ID, header and template ID travel with every message; **non-matching messages are not delivered** [VOD] ([TRAI 20-08-2024](https://trai.gov.in/sites/default/files/Direction_20082024.pdf)) |
| Recent rules | URLs/APKs/OTT links must be whitelisted (Aug 2024 direction, effective Sep–Oct 2024) [DNR]; category suffixes -P, -S, -T, -G on headers from 6 May 2025 [3P] ([Infobip](https://www.infobip.com/docs/essentials/asia-registration/dlt-registration)); variable pre-tagging (18 Nov 2025), more than 3 variables only on justified request [VOD] |
| Providers | MSG91 (REST `authkey`, Flow/template IDs), Gupshup, Exotel (`DltEntityId`, `DltTemplateId`), Kaleyra — prices not verified; domestic transactional ballpark ₹0.12–0.25 per SMS is unverified [DNR] |
| Twilio | India outbound $0.0832 per segment, failed-message fee $0.001 (Nov 2026) [VOD] ([Twilio India SMS](https://www.twilio.com/en-us/sms/pricing/in)); webhooks signed `X-Twilio-Signature` (HMAC-SHA1) |
| Recommendation [REC] | Bring-your-own-credentials per tenant (tenant's DLT registration, tenant's aggregator account); store `dlt_template_id` and typed variables on `message_templates`; validate variables before send; treat DLT onboarding as a guided checklist in settings |

### 9.9 Telephony

| Provider | Method | Auth | Events | Notes |
|---|---|---|---|---|
| Exotel | `POST /v1/Accounts/{sid}/Calls/connect` with `From` (agent), `To` (customer), `CallerId` (ExoPhone), `StatusCallback` | Basic (API key + token) | Callback with `RecordingUrl`, durations, status | India default [DNR] ([Exotel](https://developer.exotel.com/api/make-a-call-api)) |
| Knowlarity / Ozonetel | REST click-to-call and CDR push | `x-api-key` + `Authorization` (Knowlarity) | CDR webhooks | India alternatives [DNR] |
| Twilio Voice | `POST /Calls`, TwiML `<Dial>`, `<Record>` | Account SID + token | `StatusCallback`, `RecordingStatusCallback`; `X-Twilio-Signature` | International; Indian regulation restricts VoIP-to-PSTN, so not for domestic Indian calling [DNR] ([Twilio India guidelines](https://www.twilio.com/en-us/guidelines/in/voice)) |
| Aircall | Public REST; OAuth for Technology Partners | Basic / OAuth | `call.created`, `call.answered`, `call.ended` | 60 requests/min per company [DNR] |
| RingCentral | REST, OAuth 2.0 with PKCE | OAuth | Webhook subscriptions with validation token | Rate-limit groups Light/Medium/Heavy/Auth [DNR] |

Recording consent: no single Indian statute mandates business call-recording consent, but DPDP treats recordings as personal data needing notice and lawful purpose; use an IVR disclosure. US two-party consent states differ [DNR]. **Recommendation [REC]:** a provider-agnostic `ITelephonyProvider` (click-to-call, webhook → `calls` + `activities`, recording fetched into object storage) with Exotel first.

### 9.10 Payments

| Provider | Pricing | Webhooks | Platform route | Notes |
|---|---|---|---|---|
| Razorpay | 2% + 18% GST on most domestic methods; international cards about 3% + GST; 90-day fee waiver for accounts activated on or after 1 Jul 2026, capped at ₹5 lakh GMV [VOD] | `X-Razorpay-Signature` HMAC-SHA256 of raw body; retries with backoff up to 24 h; disabled after repeated failures | Partners OAuth / sub-merchant | Payment Links `POST /v1/payment_links` [DNR] ([Razorpay webhooks](https://razorpay.com/docs/webhooks/)) |
| Stripe | India about 2% domestic cards, 3% international (+2% currency conversion); locale pages differ [VOD] | `Stripe-Signature` (timestamp + HMAC-SHA256, 5-minute tolerance); retries up to 3 days | Connect (Standard/Express) | Indian businesses invite-only since 2024; `Idempotency-Key` kept 24 h [DNR] |
| PayPal | Not verified | Verify via `POST /v1/notifications/verify-webhook-signature` | Commerce Platform | Cross-border [DNR] |

**Recommendation [REC]:** payments enter the CRM as "payment link sent / paid" activities on deals and quotes; the tenant connects its own Razorpay account via Partners OAuth so the CRM never holds funds.

### 9.11 Accounting

| System | Auth and mechanics | Limits | Cost to the vendor | Complexity |
|---|---|---|---|---|
| Zoho Books | Zoho OAuth with data-centre domains (`accounts.zoho.in`), `organization_id` parameter; webhooks via workflow rules | 100 requests/min per org; daily by plan (Free 1,000 … Premium 10,000; verify) | Free | Low–Medium |
| Xero | OAuth 2.0 (30-min access, 60-day refresh), `xero-tenant-id` header, `x-xero-signature` webhooks with intent-to-receive, `If-Modified-Since` sync | 60 calls/min per tenant, 5 concurrent, 10,000/min app-wide; 5,000 calls/day per org (Starter 1,000) | Tiers: Starter (5 connections, free), Core (50), Plus (1,000), Advanced (10,000, about AUD 895/month), Enterprise; egress overage AUD 2.40/GB | Medium |
| QuickBooks Online | OAuth 2.0; `intuit-signature` webhooks carry only IDs; Change Data Capture up to 30 days | 500 requests/min per realm, 10 concurrent | App Partner Program: Builder free with 500k CorePlus credits (blocked above), Silver $300/month for 1M; Core (write) calls uncapped. **Not sold in India since 2023** | Medium |
| Tally (TallyPrime) | XML over HTTP on the customer's machine (default port 9000) or ODBC; JSON in newer releases; no cloud API | Local | Free; needs a desktop agent | High |

Sources: [VOD] [Xero pricing](https://developer.xero.com/pricing); [VOD] [Intuit FAQ](https://developer.intuit.com/app/developer/qbo/docs/get-started/partner-faq); [DNR] [Zoho Books API](https://www.zoho.com/books/api/v3/introduction/); [DNR] [Tally XML](https://help.tallysolutions.com/developer-reference/integration-using-xml-interface/). **Recommendation [REC]:** Zoho Books first for Indian SMBs, Tally via a small Windows agent (the Electron app could host it) later, Xero/QBO only for non-Indian tenants.

### 9.12 Calendars

| Provider | Method | Notes |
|---|---|---|
| Google Calendar | `events.watch` channel (headers only, no event data) + `events.list` with `syncToken`; **410 Gone → full resync**; channels expire (about 1 week) and must be recreated; 1,000,000 queries/day per project | Scopes are **sensitive, not restricted**: verification but no CASA [DNR] ([Calendar push](https://developers.google.com/calendar/api/guides/push)) |
| Microsoft Graph | Event subscriptions (≤10,080 min; 1,440 with resource data) + `calendarView/delta`; notification latency under 1 min average, 3 min max | [VOD] ([Graph subscription](https://learn.microsoft.com/en-us/graph/api/resources/subscription?view=graph-rest-1.0)) |
| CalDAV / ICS | RFC 4791 / RFC 5545 for iCloud and others | Fallback [DNR] |

### 9.13 Other CRMs and integration platforms

| Source | Method | Limits / notes |
|---|---|---|
| CSV / Excel | Field-mapping UI, dedupe preview, error file | Mandatory baseline |
| Salesforce | Bulk API 2.0 query jobs (CSV chunks), OAuth via External Client App | Daily API limits by edition (Enterprise base 100,000 + per licence); API not available on Starter/Essentials without add-on [DNR] |
| HubSpot | CRM v3 list/search/exports API, OAuth public app | Burst and daily limits by tier; 429 with `policyName`; "110 req/10 s" for public apps not confirmed [VOD] |
| Zoho CRM | Bulk Read API (up to 200k records per job), OAuth with DC domains | Credit-based limits [DNR] |
| Pipedrive | v2 cursor endpoints | Token-based daily budget; v2 endpoints cost fewer tokens [VOD] |
| Zapier / Make / n8n | Thin apps over public REST API + REST hooks | Free to build; public listing requires review and usage thresholds [DNR] ([Zapier](https://docs.zapier.com/platform/publish/integration-publishing-requirements)) |

### 9.14 Long-lead verifications to start early

Meta business verification, App Review and Tech Provider status; Google OAuth verification (and CASA if Gmail restricted scopes are used); Google Ads developer token; Microsoft Publisher Verification; Intuit and Xero tier selection; each tenant's DLT registration. These take weeks and gate launches, so they belong in Phase 1 planning even though the integrations ship later [VOD/INF].

---

## Part 10. Workflow engine design

The engine is the product's main differentiator against Odoo (which logs and skips failed automations with no retry) and the main cost driver against Zoho and Salesforce (which publish execution orders, limits and loop guards). The design below is a recommendation [REC] that adopts the patterns verified in Part 4.2 and the architecture notes: transactional-outbox triggers, a JSON rule tree shared with list filters, idempotent action executors, durable timers in Postgres, Polly v8 retries, a dead-letter table and a user-visible run log. Temporal's durable timers ("even if your Worker or Temporal Service is down when the time period completes … the Durable Timer call will resolve") are the reference semantics we reproduce in Postgres ([Temporal .NET timers](https://docs.temporal.io/develop/dotnet/workflows/timers)).

### 10.1 Components

| Component | Responsibility | Implementation |
|---|---|---|
| Workflow designer (UI) | Build trigger → conditions → actions graphs, branches, waits; validate; test-run against a sample record; publish | Angular feature with a vertical step list (not a free-form canvas in v1), config panels generated from action schemas |
| Definition store | `workflow_definitions` (identity, status, active version) and immutable `workflow_versions` (graph jsonb) | Publishing creates a new version; running instances keep their pinned version |
| Event source | Domain events written to `outbox_messages` in the same transaction as the change: `lead.created`, `lead.updated` (changed fields with old/new values), `deal.stage_changed`, `task.completed`, `message.received`, `form.submitted` | EF Core SaveChanges interceptor |
| Trigger matcher | Loads active definitions for `(tenant, object_type, event)` from HybridCache, evaluates trigger filters, creates runs idempotently (`UNIQUE (version_id, trigger_event_id)`) | Outbox consumer |
| Scheduler | Time-based triggers ("7 days before close date", "every Monday 9:00 tenant time") and SLA checks | Quartz.NET or Hangfire recurring jobs doing indexed per-tenant scans |
| Condition evaluator | Evaluates the JSON rule tree against the run context snapshot | Pure C# evaluator, typed per field definition |
| Executor | Claims ready steps, runs `IActionExecutor`, persists output, schedules next step or timer in one transaction | Worker host; `FOR UPDATE SKIP LOCKED` claiming |
| Timer service | Persists waits in `workflow_timers`, fires due timers into the ready queue | Partial index on `(fire_at) WHERE status='pending'` |
| Retry and DLQ | Transient faults retried in-step (Polly), then step-level backoff, then dead letter | `workflow_dead_letters`, admin notification, "retry from step" |
| Run log | Every run and step with inputs, outputs, errors, durations | `workflow_runs`, `workflow_step_runs` (partitioned) |
| Guards | Loop prevention, per-record caps, tenant quotas and concurrency limits, circuit breaker | Metadata on events + counters |

### 10.2 Order of execution for a record save

Publishing the order removes ambiguity that Zoho and Salesforce users rely on documentation to resolve.

| Step | What happens | Transaction |
|---|---|---|
| 1 | Validate request: permissions, FLS, field definitions, validation rules, required-by-stage fields | Request |
| 2 | Apply synchronous "before save" field defaults and formula fields | Request |
| 3 | Persist the change, write `record_field_history`, `deal_stage_history`, `audit_log` | Request (same transaction) |
| 4 | Write domain events to `outbox_messages` (with `depth`, `origin_run_id`, `caused_by`) | Request (same transaction) |
| 5 | Commit; return response | — |
| 6 | Outbox dispatcher publishes events to: assignment rules → workflow trigger matcher → SignalR notifier → outbound webhooks → search/rollup updaters | Async, ordered by consumer priority |
| 7 | Workflow actions that update records go back through steps 1–6 with `depth + 1` | Async |

Assignment rules run before workflows so that "notify owner" actions see the assigned owner, mirroring the common CRM expectation that assignment happens on creation [REC].

### 10.3 Conditions: the JSON rule tree

The same abstract syntax tree powers list-view filters, report filters, assignment-rule criteria, SLA policies and workflow conditions, so users learn one builder.

```json
{
  "all": [
    { "field": "source", "op": "in", "value": ["facebook_lead_ad", "google_lead_form", "website"] },
    { "field": "custom.city", "op": "eq", "value": "Ahmedabad" },
    { "any": [
        { "field": "score", "op": "gte", "value": 50 },
        { "field": "custom.budget_inr", "op": "gte", "value": 500000 }
    ]},
    { "field": "owner_id", "op": "is_empty" },
    { "field": "status", "op": "changed_to", "value": "qualified" },
    { "field": "created_at", "op": "within_last", "value": { "amount": 24, "unit": "hour" } }
  ]
}
```

| Operator family | Operators | Applies to |
|---|---|---|
| Comparison | `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `between` | number, currency, date, datetime |
| Text | `contains`, `not_contains`, `starts_with`, `ends_with`, `matches` (bounded regex) | text, email, phone, url |
| Set | `in`, `not_in`, `contains_any`, `contains_all` | picklist, multi-picklist, tags, owner, team |
| Presence | `is_empty`, `is_not_empty` | all |
| Change (trigger only) | `changed`, `changed_to`, `changed_from`, `changed_from_to` | all |
| Relative time | `within_last`, `within_next`, `older_than`, `relative_to_field` | date, datetime |
| Related | `related.exists`, `related.count_gte` (e.g., open tasks) | lookups, child objects |

Rules [REC]: fields are referenced by `api_name` and validated against field definitions at publish time; operators are allowlisted per data type; regex has a length limit and timeout; formula expressions (JsonLogic or NCalc) are allowed only inside formula fields and are sandboxed ([JsonLogic](https://jsonlogic.com/); [NCalc](https://github.com/ncalc/ncalc), [DNR]).

### 10.4 Actions

```csharp
public interface IActionExecutor
{
    string Type { get; }                                 // "update_field", "send_whatsapp_template", ...
    Task<ActionResult> ExecuteAsync(ActionContext ctx, JsonElement config, CancellationToken ct);
}
// ActionContext: TenantId, RunId, StepId, Record snapshot, Trigger event, IdempotencyKey ("{runId}:{stepId}")
// ActionResult: Succeeded(output) | Transient(error, retryAfter?) | Permanent(error) | Waiting(fireAt)
```

| Action | Idempotency mechanism | Error classes |
|---|---|---|
| Update field(s) | Compare-and-set on record `version`; skip if already applied (step run output recorded) | Validation failure → permanent |
| Assign owner (round-robin / load-balanced / specific / territory) | `assignment_state` row locked `FOR UPDATE`; result stored in step output | No eligible user → permanent, fallback queue |
| Create task / note / activity | `created_by_workflow_run_id` + step id unique | — |
| Send WhatsApp template | Idempotency key stored on `messages`; dedupe on `(run_id, step_id)` | Window closed / template paused → permanent; 429/5xx → transient |
| Send email / SMS | Same pattern; DLT template id validated before send | Bounce → permanent; provider 5xx → transient |
| Notify user (in-app, SignalR, email digest) | Notification dedupe key | — |
| Send webhook | Standard Webhooks `webhook-id` = idempotency key | 410 → disable endpoint; 429/5xx → transient |
| Create/convert record | Unique `(run_id, step_id)` on created record metadata | Validation → permanent |
| Wait (delay / until date / until event with timeout) | Timer row unique per `(run_id, step_id)` | — |
| Branch (if/else, switch) | Pure | — |
| Call sub-workflow | Child run with `parent_run_id`, depth + 1 | Depth exceeded → permanent |
| Send CAPI event (Meta) | `event_id` = idempotency key | 4xx invalid lead_id → permanent |

### 10.5 Durable timers, retries, backoff and dead letters

| Mechanism | Design |
|---|---|
| Timer persistence | `workflow_timers(tenant_id, run_id, step_id, fire_at, status)`; a poller every 5–15 s claims due timers with `FOR UPDATE SKIP LOCKED` and enqueues the next step. Timers survive deploys and crashes because they are rows, not in-memory delays |
| Business hours | Wait steps can use the tenant's business-hours calendar (e.g., "24 working hours"), computing `fire_at` at schedule time and recomputing if the calendar changes |
| Wait-for-event | A step can wait for an event (e.g., `task.completed` for this record) with a timeout; the trigger matcher resolves matching waits before starting new runs |
| In-step retries | Polly v8: exponential backoff with jitter, 3 attempts, honours `Retry-After`, plus circuit breaker per provider and timeout ([Polly retry](https://www.pollydocs.org/strategies/retry.html), [DNR]) |
| Step-level retries | After in-step exhaustion: reschedule at 1 min, 5 min, 30 min, 2 h, 6 h (5 more attempts) |
| Dead letter | After final failure: step `failed`, run `failed` (or continues on a configured "on error" branch), row in `workflow_dead_letters`, admin notification, UI actions "retry from step", "skip step", "cancel run" |
| Error classification | Transient (network, 5xx, 429) → retry; permanent (4xx validation, missing record, template rejected) → fail fast; throttled → retry after provider hint |

### 10.6 Loop prevention, fairness and quotas

| Guard | Rule |
|---|---|
| Causal depth | Every event carries `depth` and `origin_run_id`; the matcher skips if `depth > 3` or the same definition already ran for the same record in the same causal chain |
| Re-enrolment | Per definition: "allow re-enrolment" flag; `workflow_enrollments` records last enrolment; default off |
| Per-record cap | Max about 10 runs per record per definition per hour; excess runs are skipped and logged |
| Tenant circuit breaker | If a tenant's run rate exceeds 10× its 7-day baseline, pause new runs for that tenant and alert |
| Fair claiming | Ready steps are claimed round-robin by tenant (`ORDER BY tenant last_served_at`) so one tenant's bulk import cannot starve others |
| Concurrency per plan | For example 5 concurrent runs on Starter, 50 on Enterprise (semaphore table or Redis) |
| Action quotas | Daily caps per tenant for emails, WhatsApp, SMS and webhooks, aligned with plan limits (the vendors in Part 3 all meter actions) |
| Separate lanes | Slow executors (webhooks, email, WhatsApp) on a separate queue from fast ones (field updates, tasks) |

### 10.7 Versioning and recovery

| Concern | Design |
|---|---|
| Versioning | Publishing creates `workflow_versions.version_no + 1`; active runs keep their pinned version; draft edits never affect running instances; "pause" stops new enrolments but lets waits finish (or cancel them, user choice) |
| Migration of waiting runs | Optional "move waiting runs to new version" maps step ids; unmapped steps cancel with a log entry |
| Crash recovery | Steps claimed but not finished have `locked_until`; after expiry another worker re-claims; executors are idempotent so a re-run is safe |
| Outbox replay | Outbox rows are processed at least once; the unique `(version_id, trigger_event_id)` makes run creation idempotent |
| Disaster recovery | Timers and runs live in Postgres and are covered by PITR; after restore, timers whose `fire_at` passed fire immediately (with a "late" flag) |
| Observability | OpenTelemetry spans per run and step (`workflow.id`, `tenant.id`, `run.id`); metrics for runs started/failed, latency, queue depth per tenant |

### 10.8 Example 1: New Lead workflow

Trigger: a new lead from any channel. Goal: assign, acknowledge on WhatsApp, create a first-call task and notify the owner.

```json
{
  "key": "new_lead_intake",
  "name": "New lead: assign, acknowledge, task",
  "object_type": "lead",
  "trigger": { "type": "record_event", "event": "lead.created" },
  "conditions": { "all": [ { "field": "status", "op": "eq", "value": "new" } ] },
  "steps": [
    { "id": "s1", "type": "assign_owner",
      "config": { "strategy": "round_robin", "team": "inside_sales",
                  "respect_working_hours": true, "skip_unavailable": true, "fallback_queue": "unassigned" } },
    { "id": "s2", "type": "branch",
      "config": { "if": { "all": [ { "field": "contact.whatsapp_opt_in", "op": "eq", "value": true },
                                   { "field": "phone_e164", "op": "is_not_empty" } ] },
                  "then": ["s3"], "else": ["s4"] } },
    { "id": "s3", "type": "send_whatsapp_template",
      "config": { "template": "lead_ack_v2", "language": "en",
                  "variables": { "1": "{{record.first_name}}", "2": "{{owner.first_name}}" } } },
    { "id": "s4", "type": "create_task",
      "config": { "subject": "First call: {{record.first_name}} {{record.last_name}}",
                  "owner": "{{record.owner_id}}", "due_in": { "amount": 1, "unit": "hour", "business_hours": true },
                  "priority": "high" } },
    { "id": "s5", "type": "notify_user",
      "config": { "user": "{{record.owner_id}}", "channels": ["in_app", "push"],
                  "title": "New lead assigned", "link": "/leads/{{record.id}}" } }
  ],
  "settings": { "allow_reenrollment": false, "on_error": "continue" }
}
```

Note: `s3` continues to `s4` after it completes; `else` goes straight to `s4`; `s4` then flows to `s5`.

| Time | Event | Step | Result | Persisted |
|---|---|---|---|---|
| 10:02:11.120 | Facebook `leadgen` webhook stored in inbox | — | Lead L-981 created from Graph fetch; outbox `lead.created` (depth 0) | `inbound_webhook_events`, `leads`, `outbox_messages` |
| 10:02:11.340 | Matcher finds `new_lead_intake` v4 | — | Run R-5501 created (unique on event id) | `workflow_runs` |
| 10:02:11.360 | — | s1 assign_owner | Round-robin pointer moves from user Riya to Aman (Neha skipped: on leave) | `assignment_state`, `leads.owner_id`, step output `{owner:"Aman"}`; outbox `lead.updated` (depth 1, caused_by R-5501) |
| 10:02:11.380 | — | s2 branch | Opt-in true → s3 | step run |
| 10:02:11.900 | — | s3 send_whatsapp_template | Meta returns 429; Polly retries after 2 s; second attempt 200 with `wamid` | `messages` row (status `sent`), step attempt 2 |
| 10:02:14.050 | — | s4 create_task | Due 11:02 (inside business hours) | `tasks` with `created_by_workflow_run_id` |
| 10:02:14.070 | — | s5 notify_user | SignalR `user:{Aman}` event; push sent | `notifications` |
| 10:02:14.080 | Run completed | — | Duration 2.7 s | `workflow_runs.status = succeeded` |
| 10:02:12.000 | `lead.updated` (depth 1) from s1 reaches matcher | — | `new_lead_intake` ignores (trigger is `lead.created`); no loop | — |
| 10:02:20.000 | Meta `statuses` webhook: delivered | — | `messages.status = delivered`; activity on timeline | `messages`, `activities` |

### 10.9 Example 2: No follow-up in 24 hours, with escalation

Trigger: lead assigned. Goal: if the owner has not logged a call, WhatsApp, email or completed task within 24 business hours, remind them; after another 4 hours escalate to the team lead and reassign.

```json
{
  "key": "followup_sla_24h",
  "name": "Follow-up SLA: 24 business hours",
  "object_type": "lead",
  "trigger": { "type": "record_event", "event": "lead.updated",
               "filter": { "all": [ { "field": "owner_id", "op": "changed" }, { "field": "owner_id", "op": "is_not_empty" } ] } },
  "steps": [
    { "id": "w1", "type": "wait_for_event",
      "config": { "events": ["activity.logged", "task.completed", "message.sent"],
                  "match": { "all": [ { "field": "related_id", "op": "eq", "value": "{{record.id}}" },
                                      { "field": "actor_id", "op": "eq", "value": "{{record.owner_id}}" } ] },
                  "timeout": { "amount": 24, "unit": "hour", "business_hours": true },
                  "on_event": "end", "on_timeout": ["r1"] } },
    { "id": "r1", "type": "notify_user",
      "config": { "user": "{{record.owner_id}}", "channels": ["in_app", "email"],
                  "title": "SLA breach: no follow-up on {{record.first_name}} in 24h" } },
    { "id": "r2", "type": "update_field", "config": { "fields": { "custom.sla_status": "breached" } } },
    { "id": "w2", "type": "wait_for_event",
      "config": { "events": ["activity.logged", "task.completed", "message.sent"],
                  "match": { "all": [ { "field": "related_id", "op": "eq", "value": "{{record.id}}" } ] },
                  "timeout": { "amount": 4, "unit": "hour", "business_hours": true },
                  "on_event": "end", "on_timeout": ["e1"] } },
    { "id": "e1", "type": "notify_user",
      "config": { "user": "{{owner.manager_id}}", "channels": ["in_app", "whatsapp"],
                  "title": "Escalation: lead {{record.first_name}} untouched for 28h" } },
    { "id": "e2", "type": "assign_owner",
      "config": { "strategy": "load_balanced", "team": "{{record.team_id}}", "exclude": ["{{record.owner_id}}"] } },
    { "id": "e3", "type": "create_task",
      "config": { "subject": "Escalated lead: call within 1h", "owner": "{{record.owner_id}}",
                  "due_in": { "amount": 1, "unit": "hour" }, "priority": "urgent" } }
  ],
  "settings": { "allow_reenrollment": true, "reenrollment_cancels_waiting_run": true, "max_runs_per_record_per_hour": 3 }
}
```

| Time (tenant business hours 09:00–18:00, Mon–Sat) | Event | Step | Result |
|---|---|---|---|
| Mon 10:02 | Owner set to Aman (from Example 1, depth 1) | Run R-5502 created | — |
| Mon 10:02 | — | w1 | Timer `fire_at` = Wed 16:02 (24 business hours: Mon 7h58 + Tue 9h + Wed 7h02); waiting subscription stored |
| Wed 16:02 | Timer fires; no matching event | r1 | In-app + email reminder to Aman |
| Wed 16:02 | — | r2 | `custom.sla_status = breached`; emits `lead.updated` with depth 1 (caused by R-5502); `followup_sla_24h` ignores it because `owner_id` did not change |
| Wed 16:02 | — | w2 | Timer `fire_at` = Thu 11:02 (4 business hours: Wed 16:02–18:00 = 1h58, then Thu 09:00–11:02) |
| Thu 11:02 | Timer fires | e1 | Team lead notified in-app and on WhatsApp (utility template) |
| Thu 11:02 | — | e2 | Reassigned to Priya (lowest open-lead count); emits `lead.updated` (owner changed, depth 1) |
| Thu 11:02 | Owner change matches `followup_sla_24h` again | New run R-5640 | Allowed: re-enrolment on, depth 1 < 3, 2nd run this hour < cap 3; the previous run R-5502 is finishing so nothing is cancelled |
| Thu 11:02 | — | e3 | Urgent task for Priya, due 12:02 |
| Thu 11:40 | Priya logs a call | R-5640 w1 | Wait resolves on event → run ends `succeeded`; SLA met |

Alternative path: if Aman had logged a call on Monday at 15:00 or any time before Wednesday 16:02, `w1` would resolve on the event and the run would end with no reminder. If an admin reassigns the lead manually while R-5502 is waiting, the new enrolment cancels the waiting run (`reenrollment_cancels_waiting_run`), preventing duplicate reminders.

### 10.10 Example 3: Deal Won

Trigger: deal moves to a stage of type `won`. Goal: stamp dates, create onboarding tasks, send a thank-you, issue a payment link if unpaid, notify finance, post a webhook and feed Meta CAPI.

```json
{
  "key": "deal_won",
  "name": "Deal won: onboarding and finance handoff",
  "object_type": "deal",
  "trigger": { "type": "record_event", "event": "deal.stage_changed",
               "filter": { "all": [ { "field": "stage.stage_type", "op": "changed_to", "value": "won" } ] } },
  "steps": [
    { "id": "d1", "type": "update_field",
      "config": { "fields": { "won_at": "{{now}}", "account.custom.customer_since": "{{today}}", "account.custom.lifecycle": "customer" } } },
    { "id": "d2", "type": "create_task",
      "config": { "subject": "Kick-off call with {{deal.primary_contact.name}}", "owner": "{{deal.owner_id}}",
                  "due_in": { "amount": 2, "unit": "day", "business_hours": true } } },
    { "id": "d3", "type": "send_whatsapp_template",
      "config": { "to": "{{deal.primary_contact.phone_e164}}", "template": "deal_won_thanks", "language": "en",
                  "variables": { "1": "{{deal.primary_contact.first_name}}" } } },
    { "id": "d4", "type": "branch",
      "config": { "if": { "all": [ { "field": "custom.payment_status", "op": "neq", "value": "paid" },
                                   { "field": "amount", "op": "gt", "value": 0 } ] },
                  "then": ["d5"], "else": ["d6"] } },
    { "id": "d5", "type": "create_payment_link",
      "config": { "provider": "razorpay", "amount": "{{deal.amount}}", "currency": "{{deal.currency}}",
                  "description": "{{deal.name}}", "notify": ["whatsapp", "email"], "expire_in_days": 7 } },
    { "id": "d6", "type": "notify_user",
      "config": { "role": "finance", "channels": ["in_app", "email"],
                  "title": "Deal won: {{deal.name}} ({{deal.currency}} {{deal.amount}})" } },
    { "id": "d7", "type": "send_webhook", "config": { "event_type": "deal.won" } },
    { "id": "d8", "type": "send_capi_event",
      "config": { "event_name": "Purchase", "when": { "field": "lead.source_detail.meta_lead_id", "op": "is_not_empty" } } }
  ],
  "settings": { "allow_reenrollment": false, "on_error": "continue_and_flag" }
}
```

| Time | Step | Result | Notes |
|---|---|---|---|
| 14:30:00 | Trigger | User drags deal D-221 to "Won" on the Kanban board; request writes `deal_stage_history` and outbox `deal.stage_changed` | Optimistic UI update confirmed by 200 + new version |
| 14:30:00.4 | d1 | `won_at`, account `customer_since`, lifecycle `customer` | Emits `deal.updated` / `account.updated` (depth 1); no workflow matches |
| 14:30:00.5 | d2 | Kick-off task due in 2 business days | — |
| 14:30:01.1 | d3 | WhatsApp template sent; utility category charged per Oct 2026 rules (outside service window) | Cost recorded on `messages.cost_amount` |
| 14:30:01.2 | d4 | `payment_status = pending` → d5 | — |
| 14:30:01.9 | d5 | Razorpay `POST /v1/payment_links` returns 503 → Polly 3 attempts fail → step rescheduled at +1 min | Step status `retrying` visible in run log |
| 14:31:02 | d5 (step attempt 2) | 200; link id stored; activity "Payment link sent" | Idempotency key `R-7001:d5` prevents duplicate links |
| 14:31:02.3 | d6 | Finance notified | — |
| 14:31:02.6 | d7 | Outbound webhook to tenant's ERP endpoint; `webhook-id` = event id; 200 | Delivery logged |
| 14:31:03 | d8 | Lead had `meta_lead_id` → CAPI event with `action_source: system_generated` | Closes the ad-optimisation loop (Part 9.4) |
| Later | Razorpay `payment_link.paid` webhook | Inbox → `custom.payment_status = paid`; activity on deal timeline | Separate small workflow can thank the customer |

### 10.11 Build versus buy

| Option | Fit | Verdict [REC] |
|---|---|---|
| Custom engine on Postgres (this design) | Tenant-authored, simple-to-medium graphs; full control of quotas, fairness and UI | **Build** |
| Temporal (.NET SDK) | Strongest durability and versioning; needs a cluster or Temporal Cloud; deterministic code means interpreting tenant graphs inside a generic workflow | Revisit for multi-week orchestrations with compensation |
| Elsa Workflows 3 (MIT) | Embeddable designer and persistence; couples the domain to Elsa's activity model; its MassTransit integration is affected by MassTransit v9 licensing [DNR] | Prototype only |
| Workflow Core, Azure Durable Functions | Lightweight or cloud-specific | Not needed |

---

## Part 11. UI/UX design

The UI recommendations draw on the vendor UI observations in Part 2 (HubSpot's record-page left/middle/right layout, Zoho's Canvas and Kiosk, Odoo's Kanban-first pipeline, LeadSquared's mobile field-sales focus, Salesforce Lightning's configurable pages, Freshsales' built-in phone and email) and on the existing mini-CRM screens (role dashboards for Admin, Employee and Platform Owner; Kanban; Activity Timeline; Team Comments). All screen designs are [REC].

### 11.1 Design principles

| Principle | What it means in practice | Who does it well today |
|---|---|---|
| Speed to first action | A sales rep can open the app and see "who do I call now" without navigating | LeadSquared (task-centric mobile), Freshsales (built-in phone) |
| One record, one page | Everything about a lead/contact/deal (fields, timeline, tasks, messages, files) on one page with three columns | HubSpot record pages |
| Simple by default, advanced on demand | Defaults ship pre-configured (pipeline, stages, fields, views); advanced options sit behind "More" or settings | HubSpot free CRM |
| Same filter builder everywhere | List views, reports, workflows and assignment rules share one builder (Part 10.3) | Salesforce list views and report filters |
| Keyboard and bulk friendly | Command palette (Ctrl/Cmd+K), multi-select bulk actions, inline edit | Modern tools; partially HubSpot and Salesforce |
| Real time without surprise | Live updates arrive as subtle highlights; never move a row under the cursor; conflicts surface as "this record changed, reload" | — |
| Mobile and desktop parity for reps | Core rep flows (today's tasks, call, log outcome, WhatsApp) work on a phone | LeadSquared, Zoho mobile |

### 11.2 Screens

| Screen | Purpose | Key elements | Simple mode | Advanced mode |
|---|---|---|---|---|
| Dashboard (role-based) | Start-of-day overview | Rep: today's tasks, overdue follow-ups, new leads assigned, SLA breaches, my pipeline value; Manager: team leaderboard, lead response time, funnel conversion, pipeline by stage, forecast vs target; Admin: usage, integration health, failed workflows | Fixed widgets per role (the existing Admin/Employee/Platform Owner dashboards) | Custom dashboards built from saved reports, filters, drill-down, scheduled email |
| Sidebar navigation | Global structure | Home, Inbox (badge), Leads, Contacts, Accounts, Deals, Tasks, Activities, Campaigns, Reports, Automation, Settings; collapsible; tenant switcher for multi-org users; global search and command palette at top | Shows only enabled modules | Customisable order, pinned saved views, custom objects |
| Lead list | Work the queue | Saved views as tabs ("My new leads", "Uncontacted > 24h", "Hot"), column chooser, filter builder, inline edit, bulk assign/status/tag/WhatsApp, keyset paging with virtual scroll, score and SLA badges, last-activity column | Three default views, quick filters (owner, status, source, date) | Full filter AST, custom columns from custom fields, export, shared views |
| Lead detail | Qualify and convert | Header: name, status chip, owner, score, SLA timer, quick actions (call, WhatsApp, email, task, convert); left: key fields grouped by sections from field definitions; centre: activity timeline with composer tabs (note, call log, WhatsApp, email); right: tasks, related deals, campaign/source info, duplicates warning, files | Fixed layout, required fields only | Page layouts per role/record type, field-level security, related lists config |
| Contact detail | Relationship history | Same three-column layout; consent badges (WhatsApp/email/SMS opt-in with timestamp); account link; deals; conversations across channels | — | Multiple account relationships, custom related lists |
| Deal Kanban | Move deals through stages | Pipeline selector, columns with count and sum, card (name, amount, close date, owner avatar, days in stage, rotting colour), drag-and-drop with required-field prompt on stage entry, won/lost drop zones with lost-reason prompt, filters, "load more" per column | One pipeline, default stages | Multiple pipelines, stage probabilities, weighted totals, swimlanes by owner |
| Activity timeline | Unified history | Reverse-chronological feed across calls, meetings, emails, WhatsApp, notes, stage changes, system events; type filters; pinned notes; @mentions; threaded comments (existing Team Comments) | All types | Saved filters, export, audit view for admins |
| Workflow builder | Automate | Vertical step list: trigger card → condition card (shared filter builder) → action cards; branch splits shown as indented paths; side panel for action config with variable picker; validation errors inline; "test with record" dry run; version history; run log tab with per-step inputs/outputs and retry buttons | Templates gallery ("New lead intake", "24h follow-up SLA", "Deal won") with fill-in-the-blanks | Branches, waits for events, sub-workflows, webhooks, error branches |
| Reports | Measure | Report types (leads, deals, activities, campaigns), group-by and measures, chart picker, filters, date ranges, drill to records; standard reports: lead source ROI, response time, funnel, pipeline velocity, win/loss, forecast, rep activity | Pre-built reports with filters | Custom report builder, cross-object joins (lead→deal→campaign), scheduled exports |
| Communication inbox | Reply across channels | Three panes: conversation list (filters: mine, unassigned, open, pending; channel icons; 24 h window timer for WhatsApp), conversation thread with template picker when the window is closed, right pane with linked lead/contact and quick actions (create lead, assign, add task) | WhatsApp + email | Instagram, Messenger, SMS, assignment rules, canned responses, SLAs, bots |
| Settings | Configure the tenant | Company profile, users and invitations, roles and permission sets, teams, pipelines and stages, fields and layouts, assignment rules, SLAs and business hours, templates, integrations (connection status, renewal, errors), webhooks, API keys, data import/export, audit log, billing and usage meters (WhatsApp cost, workflow runs, storage) | Guided setup checklist | Full admin, sandbox/test mode later |

### 11.3 Simplicity versus advanced capability

| Decision | Simple path (default) | Advanced path |
|---|---|---|
| Lead vs contact model | Leads convert to contact + account + deal in one click | Configurable conversion mapping, skip-lead mode for B2C |
| Pipelines | One pipeline with 6 default stages | Multiple pipelines, per-stage required fields and probabilities |
| Permissions | Three roles: Admin, Manager, Sales Rep with Own/Team/All presets | Permission sets, role hierarchy, field-level security, sharing rules |
| Automation | Template gallery with toggles | Full builder with branches and waits |
| Custom fields | Add a field from the record page ("+ field") | Field manager with types, validation, layouts, indexing |
| Reports | Pre-built reports | Builder with cross-object joins |
| Onboarding | Setup checklist (import CSV, invite team, connect WhatsApp, add web form) | Migration from other CRMs, API keys, webhooks |

The pattern follows HubSpot's free-to-enterprise progression (identical object model, features unlocked as needs grow) rather than Salesforce's configure-first approach, which suits Indian SMBs that need value on day one [INF].

### 11.4 Angular implementation notes

| Topic | Recommendation [REC] | Basis |
|---|---|---|
| Structure | `app/core` (auth, tenant context, ProblemDetails interceptor, SignalR service), `app/shared/ui` (design system on Tailwind v4 + CDK), `app/features/{leads,contacts,accounts,deals,kanban,inbox,automation,reports,settings}` lazy-loaded with route-level providers | Architecture notes |
| Change detection | v22 defaults to OnPush (old Default renamed `Eager`); audit existing components and mark legacy ones `ChangeDetectionStrategy.Eager` or convert to signals | [3P] [Ninja Squad Angular 22](https://blog.ninja-squad.com/2026/06/03/what-is-new-angular-22.0) |
| Data loading | `httpResource()` / `resource()` for request-scoped reads (detail pages, lookups); NgRx SignalStore with `withEntities` for collections patched by SignalR (Kanban, list views, inbox) | [3P] Ninja Squad; [DNR] [NgRx SignalStore](https://ngrx.io/guide/signals/signal-store) |
| Real-time | One SignalR connection; events `{type, id, version}` → store `reload()` or entity patch only if `version` is newer; ignore own echoes via correlation id | Part 7 |
| Forms | Signal Forms (stable in v22) driven by `field_definitions`: build model + schema (required, regex, min/max, picklist), render via `@switch (field.dataType)` component registry; FLS hides or disables fields; migrate existing Reactive Forms incrementally | [3P] Ninja Squad; [DNR] [Signal Forms guide](https://angular.dev/guide/forms/signals) |
| Large lists | Server keyset paging + CDK virtual scroll with fixed row height, or a virtualised grid (AG Grid Community / TanStack Table) for configurable columns | [DNR] [CDK scrolling](https://material.angular.dev/cdk/scrolling/overview) |
| Kanban | CDK drag-drop (`cdkDropListGroup`, `transferArrayItem`), optimistic move with rollback on 409/412, per-column "load more" because drag-drop and virtual scroll combine imperfectly [INF] | [DNR] [CDK drag-drop](https://material.angular.dev/cdk/drag-drop/overview) |
| Heavy widgets | `@defer (on viewport)` for charts, timeline, rich-text editor | [DNR] [Deferrable views](https://angular.dev/guide/templates/defer) |
| Uploads | HttpClient uses Fetch by default in v22 and Fetch does not report upload progress; upload attachments that need a progress bar with a direct XMLHttpRequest PUT to the presigned URL | [3P] Ninja Squad |
| Electron | Keep the Electron shell for desktop users (notifications, telephony softphone, Tally agent later); ship the same Angular app as a web/PWA for mobile reps; OAuth via system browser + PKCE | Repo state; [REC] |
| Accessibility and i18n | Angular Aria/CDK a11y primitives; i18n for English plus Hindi/Gujarati later; INR formatting with lakh/crore grouping via `Intl.NumberFormat('en-IN')` | [INF] |

---

## Part 12. Development roadmap

The roadmap starts from the repository's current state (Part 7.1): auth, companies, employees, leads, Kanban, activity timeline, comments, notifications and a WhatsApp inbound inbox already exist. Phase 1 therefore hardens the foundation rather than building it. Durations are rough planning estimates for a team of three to four developers and one QA engineer, not research findings [INF]; complexity uses S/M/L/XL.

### 12.1 Phase overview

| Phase | Theme | Main outcome | Complexity | Indicative duration [INF] | Depends on |
|---|---|---|---|---|---|
| 1 | Foundation hardening | Safe multi-tenancy, background processing, audit, permissions v2, observability | L | 6–8 weeks | — |
| 2 | Core CRM complete (sellable MVP) | Lead capture from forms/Meta/CSV, dedupe, round-robin, contacts/accounts/deals with stage history, tasks, WhatsApp one-to-one, workflow v1 | XL | 10–12 weeks | 1 |
| 3 | Automation and communication depth | Durable workflows with timers/retries/run log, SLAs, routing v2, email/SMS/telephony/calendar, custom fields and saved views, dashboards v1 | XL | 10–12 weeks | 2 |
| 4 | Revenue and platform | Products, quotes, payment links, report builder, forecasting, public API, outbound webhooks, Zapier/Make/n8n | L | 8–10 weeks | 3 |
| 5 | Marketing, support and ecosystem | Campaigns and attribution, bulk WhatsApp (MM API ready), sequences, tickets, accounting (Zoho Books, Tally agent), migration connectors, custom objects | XL | 10–14 weeks | 3, 4 |
| 6 | Enterprise | SSO/SCIM, sharing rules, advanced FLS, sandbox, dedicated-DB stamps, long audit retention, analytics store | XL | 10–14 weeks | 4 |
| 7 | AI | Predictive scoring, summaries, next best action, assistant, WhatsApp bot, AI usage ledger | L | 8–12 weeks (ongoing) | 3, 5 |

### 12.2 Phase details

**Phase 1: Foundation hardening**

| Item | Detail |
|---|---|
| Features | Fail-closed named EF Core query filters (`Tenant`, `SoftDelete`) replacing `!HasTenant \|\| …`; PostgreSQL `ENABLE` + `FORCE ROW LEVEL SECURITY` with `set_config('app.tenant_id', …, true)` per transaction; separate migration-owner and app roles; transactional outbox + dispatcher; job runner (Quartz.NET or Hangfire Open) in a Worker host; append-only `audit_log` via SaveChanges interceptor; permission sets with Own/Team/All scopes and role closure table; `edition_limits` and `usage_counters`; OpenTelemetry + Serilog enrichment; RFC 9457 errors, ETag/If-Match from `Version`, idempotency keys, keyset pagination; public website form endpoint with Turnstile and consent capture |
| Order | 1) tenancy fix and RLS → 2) outbox and Worker host → 3) audit → 4) permissions v2 → 5) API conventions → 6) web forms |
| Testing | Cross-tenant leak tests for every endpoint and every background job (run with no tenant set and assert zero rows); RLS integration tests through PgBouncer in transaction mode; outbox crash/replay tests; permission matrix tests; ASVS L2 checklist items for auth and session |
| Deliverables | ADR 001 revised; tenancy test suite in CI; Worker host deployable; audit log viewer (admin); public form embed snippet |
| Risks | RLS performance regressions (mitigate with `tenant_id`-leading indexes and query plans in CI); hidden code paths relying on fail-open behaviour (platform-owner dashboards must move to an explicit audited bypass) |

**Phase 2: Core CRM complete (sellable MVP)**

| Item | Detail |
|---|---|
| Features | Leads with source attribution (`source_detail`), dedupe on email/phone with merge, round-robin assignment with skip-unavailable; contacts, accounts, lead conversion; pipelines and stages with required fields, deal Kanban with stage history and lost reasons; tasks, reminders, unified activity timeline; CSV import with mapping, dedupe preview and error file; export; Meta Lead Ads (leadgen webhook, backfill, store `meta_lead_id`); Google Forms via Apps Script snippet; WhatsApp Cloud API one-to-one via Embedded Signup with template library and 24 h window; basic inbox for WhatsApp; workflow v1 (instant triggers, conditions, update field, create task, assign, notify, send template); default dashboards per role; mobile-responsive rep views |
| Dependencies | Phase 1 outbox (assignment and workflows), RLS (public webhooks), audit |
| Order | Leads/contacts/accounts → deals/stage history → tasks/timeline → CSV import → web forms + Meta Lead Ads → WhatsApp → workflow v1 → dashboards |
| Testing | Contract tests with recorded Meta payloads (leadgen, messages, statuses); signature verification negative tests; duplicate webhook delivery tests; import tests with 50k-row files; Kanban concurrency (409) tests; Playwright end-to-end for lead → deal → won |
| Deliverables | Pilot-ready product for 3–5 Indian SMB tenants; onboarding checklist; Meta App Review and business verification completed |
| Risks | Meta App Review and Tech Provider approval lead time (start in Phase 1); India WABA INR requirement from 1 Jan 2027 must be checked at onboarding; scope creep in custom fields (keep to standard fields + jsonb basics) |

**Phase 3: Automation and communication depth**

| Item | Detail |
|---|---|
| Features | Workflow v2 (durable timers, wait-for-event, business hours, retries with backoff, DLQ, run log UI, versioning, loop guards, per-tenant fairness and quotas); SLA policies and escalation; routing v2 (load-balanced, capacity caps, working hours, reassignment on SLA breach); email: Microsoft Graph sync, IMAP/SMTP, Gmail send-only, templates, open/click tracking (clicks prioritised); SMS via DLT aggregators (BYO credentials, DLT template registry); telephony click-to-call with Exotel and call logging/recordings; Google and Microsoft calendar sync; Instagram DMs and comments into inbox; Meta CAPI for CRM stage events; Google Ads lead form webhook and GCLID capture; custom fields (field definitions, jsonb, FLS basics) and saved views with shared filter builder; dashboards v1 with rollup tables; global search (FTS + trigram) |
| Dependencies | Phase 2 workflow v1 and inbox; Google OAuth verification and Microsoft Publisher Verification |
| Testing | Timer correctness across DST-free IST and other time zones, business-hour calculations, crash-in-the-middle recovery, loop-prevention tests, load test of 1M timers; provider sandbox tests (Exotel, MSG91); Graph subscription renewal tests; search relevance spot checks |
| Deliverables | Template gallery (new-lead intake, 24 h SLA, deal won); integration health page; custom field manager |
| Risks | Gmail restricted scopes push towards CASA: keep send-only; DLT onboarding friction per tenant; per-tenant runaway automations (circuit breaker must ship with v2) |

**Phase 4: Revenue and platform**

| Item | Detail |
|---|---|
| Features | Product catalogue with GST/HSN fields; quotes with PDF generation and e-sign later; Razorpay payment links via Partners OAuth (Stripe for international); deal line items; report builder (group-by, measures, cross-object, scheduled exports); forecasting (weighted pipeline, categories, targets per rep); public REST API with API keys/OAuth2, OpenAPI docs and rate limits per plan; outbound webhooks (Standard Webhooks, retries, replay UI, SSRF guard); Zapier, Make and n8n apps |
| Dependencies | Custom fields and filter DSL (reports), outbox (webhooks), permission predicates (API) |
| Testing | API contract tests from OpenAPI; webhook delivery chaos tests (timeouts, 410, 429); payment webhook signature and replay tests; report permission tests (no record leakage via aggregates) |
| Deliverables | Developer portal; first marketplace listings; finance-ready quote-to-payment flow |
| Risks | Report queries hurting OLTP (use replica and rollups); API abuse (per-tenant limits backed by Redis once multi-instance) |

**Phase 5: Marketing, support and ecosystem**

| Item | Detail |
|---|---|
| Features | Campaigns with members and multi-touch attribution (UTM, Meta, Google); Meta Ads insights for cost per lead and ROI; bulk WhatsApp campaigns with opt-in enforcement, category-aware routing and readiness for the Marketing Messages API (Cloud API marketing sunset 13 Oct 2027); email sequences; simple ticketing (cases, SLAs, canned responses); Zoho Books integration; Tally agent (XML over HTTP, port 9000) packaged with Electron; Xero/QBO for non-Indian tenants; migration connectors (Salesforce Bulk 2.0, HubSpot exports, Zoho Bulk Read, Pipedrive v2); custom objects with relations; WhatsApp cost meter (1,000 free service messages per number) |
| Dependencies | Phase 3 inbox and workflows, Phase 4 API and reports |
| Testing | Bulk send throttling against messaging limits; consent enforcement tests; Tally agent on Windows variants; migration dry-run with sample exports |
| Deliverables | Marketing module, support module, accounting connectors, migration wizard |
| Risks | WhatsApp quality rating drops from bulk sends (enforce opt-in and frequency caps); Tally variability across installs |

**Phase 6: Enterprise**

| Item | Detail |
|---|---|
| Features | SSO (SAML/OIDC) and SCIM via OpenIddict or Keycloak; MFA enforcement policies; sharing rules and manual sharing (`record_shares`), advanced field-level security, territory management; sandbox/test tenants with metadata deploy; dedicated-database stamps for large or regulated tenants; per-tenant export/restore tooling; audit retention and archive; analytics store (ClickHouse via CDC) for large tenants; IP allowlists; BYOK investigation |
| Dependencies | Phase 1 permission model; Phase 4 API |
| Testing | Penetration test; ASVS L2 full audit; sharing-recompute performance; stamp migration rehearsal; DR drill (RPO ≤ 5 min, RTO ≤ 1 h) |
| Deliverables | Enterprise plan, security whitepaper, DPDP/GDPR documentation (DSAR, erasure, consent) |
| Risks | Sharing-rule recomputation cost; operational load of multiple stamps |

**Phase 7: AI**

| Item | Detail |
|---|---|
| Features | AI usage ledger and per-tenant caps (vendors all meter AI by credits or tokens, Part 1 finding 8); predictive lead scoring per tenant (naive Bayes in the style of Odoo's open-source model, then gradient boosting); call and conversation summaries; email/WhatsApp reply drafting; next-best-action suggestions; natural-language report questions; WhatsApp qualification bot with human handoff; duplicate detection with fuzzy matching |
| Dependencies | Clean activity data (Phases 2–3), messages and calls (Phase 3), consent records |
| Testing | Offline evaluation of scoring (AUC vs rule-based baseline), prompt-injection tests on inbound messages, PII redaction tests, cost regression tests |
| Deliverables | AI add-on plan; model cards per feature |
| Risks | Cost overruns (ledger first), hallucinated actions (AI suggests, user confirms), data protection obligations for processing personal data with third-party models |

### 12.3 What to postpone, and why

| Postpone | Until | Reason |
|---|---|---|
| Full Gmail two-way sync (restricted scopes) | Revenue justifies an annual CASA assessment | Verification and assessment cost; Graph + IMAP + Gmail send cover MVP |
| Custom objects | Phase 5 | jsonb custom fields cover most SMB needs; custom objects multiply UI and permission work |
| Free-form canvas workflow designer | After v2 adoption | Vertical step builder is easier to use and build |
| Temporal / Elsa adoption | Multi-week orchestrations with compensation appear | Custom engine is sufficient and cheaper |
| Microservices, Kafka/RabbitMQ | Measured need (Part 7.4) | Modular monolith + Worker host gives isolation without network boundaries |
| Citus / sharding | One primary saturates after partitioning and replicas | Premature distribution adds cost and complexity |
| OpenSearch / Typesense | Postgres FTS proves insufficient (~10M+ rows or relevance demands) | Extra system to run |
| ClickHouse analytics | Large-tenant ad-hoc analytics demand | Rollups and replicas suffice early |
| Marketing automation suite (landing-page builder, A/B testing) | Phase 5+ and market feedback | HubSpot's core strength; compete on WhatsApp-led marketing instead |
| QuickBooks Online | Non-Indian tenants exist | Not sold in India since 2023; Builder tier caps reads |
| Service Cloud-style omnichannel routing | Support module traction | Large scope |
| Native mobile apps | PWA usage data shows need | PWA + Electron cover early users |
| AI agents acting autonomously | AI ledger, evaluation and guardrails exist | Cost and trust |

---

## Part 13. Answers to the key questions and the master feature checklist

### 13.1 The fifteen questions from the brief

Each verdict below is a **recommendation [REC]** drawn from the verified evidence in Parts 2–4 and the "Best implementation" column of the Part 3 matrices. "Best" means best-documented mechanics a new product should learn from, not best value for a buyer. Where the winner depends on paid add-ons or high tiers, that is stated.

| # | Question | Verdict | Why (evidence) | Runner-up / caveat |
|---|---|---|---|---|
| 1 | Which CRM has the best lead management? | **LeadSquared** | The Distribution Engine handles round-robin, weighted, load-balanced and performance-based routing. It respects check-in, workday, holiday and leave calendars, queues after-hours leads and reassigns when first response breaches the SLA. Dedupe on up to 3 unique fields with phone normalisation; merge up to 20 leads. Native connectors for Indian lead portals and Meta/Google ads; lead, engagement and quality scores (Parts 2, 3.2, 4.1). | Distribution Engine, Opportunities and most capture connectors are **paid add-ons**. **Zoho** is the best-value alternative (assignment rules, scoring, enrichment quota). **HubSpot** has the best scoring tool (fit/engagement, decay, A1–C3 grid). |
| 2 | Which has the best workflow automation? | **Salesforce (Flow)** for power; **Zoho** for value | Flow has record-triggered before/after-save flows, scheduled paths, platform-event triggers, fault paths, a paused/failed interview UI and approvals. Zoho publishes its execution order (Assignment → … → Blueprint → CommandCenter), loop guards (2 self-retriggers, 3 cross-rule), scheduled actions that reschedule on date change, and Blueprint process gating (Parts 3.7, 4.2). | **HubSpot** documents retry semantics best (3-day backoff, 429 Retry-After). **LeadSquared** has the most usable failure report with manual retry. Odoo and Freshsales have no retry or run-history UI. |
| 3 | Which has the best sales pipeline management? | **Salesforce** | Stage metadata carries probability and forecast category, plus a history object, collaborative forecasts with quotas and adjustments, Pipeline Inspection, opportunity splits and Path guidance (Parts 3.4, 4.4). | **HubSpot** for usability: board views, required properties per stage, date-entered/exited stage properties. **Zoho Blueprint** for enforcing a process at each stage. |
| 4 | Which has the best communication integration? | **LeadSquared** (India / high-velocity B2C); **HubSpot** (inbox and chat) | LeadSquared: one WhatsApp connector across 18 providers including Meta Cloud API, bulk + Converse two-way inbox, ~31 DLT-aware SMS providers, telephony connectors (Exotel, Ozonetel, Knowlarity) with agent pop-ups, Indic-language call analysis. HubSpot: unified conversations inbox, live chat, bots, native calling with recording (Parts 3.6, 4.3). | **Freshsales** has the most integrated built-in phone (Freshcaller numbers, masking, recording). Salesforce needs the Messaging add-on for WhatsApp/SMS; Zoho has no native SMS and no WhatsApp bulk or bots. |
| 5 | Which has the best reporting and analytics? | **Salesforce** | Custom report types; tabular/summary/matrix/joined reports; cross filters; dynamic dashboards that run as the viewing user; reporting snapshots and historical trending; CRM Analytics/Tableau above that (Part 3.9). | **HubSpot** for ease of use (cross-object builder, attribution). **Odoo** pivot/graph/cohort views on every model come free. LeadSquared limits custom reports per user. |
| 6 | Which has the best customization capabilities? | **Salesforce** | Metadata-driven custom objects and fields with no DDL (MT_Data design), Dynamic Forms, validation and formula fields, roll-ups, Apex, LWC, Flow, and a full API set: REST, Bulk 2.0, Composite, GraphQL, Pub/Sub (Parts 2, 4.8). | **Odoo**: open-source Python modules plus Studio, so you can change anything, but Studio, the External API and multi-company require the Custom plan. **Zoho**: Deluge functions, Client Script, up to 500 custom modules on Ultimate. |
| 7 | Which has the best user and permission management? | **Salesforce** | Org-wide defaults → role hierarchy → owner/criteria sharing rules → teams/territories → manual and Apex sharing, narrowed by restriction rules; field-level security; permission set groups; Shield audit and event monitoring. Precomputed group-membership tables keep it fast (Parts 3.9, 4.8). | **HubSpot**'s Own/Team/All scopes per object are the right **simple** model to ship first. **Zoho** copies the Salesforce shape (roles, profiles, sharing rules) at a lower price. |
| 8 | Which has the best AI features? | **Salesforce Agentforce** for capability; **HubSpot Breeze** for packaged SMB usability | Agentforce: SDR/sales agents and the Einstein Trust Layer (masking, grounding that respects sharing), but $500 per 100K credits or $150/user add-ons. Breeze: Copilot, Prospecting and Customer agents with included monthly credits (Part 3.10). | **Zoho** is the only one with bring-your-own LLM key. **LeadSquared** leads on Indic-language call analysis and a permission-aware copilot. **Odoo** has the only transparent, open-source predictive scoring. **All six now meter AI.** |
| 9 | Which CRM provides the best overall feature coverage? | **Salesforce** (with add-on clouds) | It covers every module in the brief at depth, but mid-market capability starts at $195/user (Core) and WhatsApp, CPQ, marketing and PRM are add-ons (Parts 2, 3.1). | Best coverage **per rupee**: **Zoho** (CRM Plus bundle). Broadest **suite** if ERP counts: **Odoo** (CRM → quote → invoice → inventory). |
| 10 | Which features should I take inspiration from each CRM? | See the table in 13.2 | — | — |
| 11 | What are the common weaknesses and gaps across these six CRMs? | See 13.3 | — | — |
| 12 | What opportunities exist to build a better CRM? | See 13.3 | — | — |
| 13 | What should my CRM offer to stand out in the market? | **A WhatsApp-native, India-first sales CRM for SMB and mid-market, with automation you can trust and pricing without cliffs** | Concretely: (a) WhatsApp templates, inbox, bulk sending and a cost meter included, not an add-on. (b) Availability- and SLA-aware lead routing in the core plan. (c) Store the Meta Lead ID and send stage changes back through Conversions API for CRM, so ads optimise on lead quality. (d) A visible run log for every workflow, with retries, dead-letter queue and one-click replay. (e) Merge with undo. (f) DLT SMS, Exotel/Indian telephony, Tally/Zoho Books, INR and GST out of the box. (g) Transparent, explainable AI scoring with a per-tenant AI budget (Parts 1, 3, 4.1, 9). | Do not compete with HubSpot on marketing suites or with Salesforce on enterprise customization in year one. |
| 14 | What should I build first if I am starting from scratch? | **Phase 1 foundation, then the lead → deal core** | 1) **Fix tenant isolation first**: make the fail-open EF filter fail closed and add FORCE RLS (Part 7.1). 2) Organizations, users, roles with Own/Team/All scopes, audit log. 3) Leads with web form, CSV and API capture, dedupe and round-robin. 4) Contacts/accounts, conversion. 5) Deals with Kanban and **stage history from day one**. 6) Tasks and activity timeline. 7) WhatsApp one-to-one + email. 8) Rule-based workflows on the outbox. 9) Dashboards. Start Meta/Google/Microsoft app verifications in Phase 1, because approvals take weeks (Parts 5 Cat. 1, 6, 12). | Category 1 in Part 5 is the full MVP list. |
| 15 | What should I absolutely avoid building in the initial version? | **The 12.3 postpone list** | Custom objects; a free-form canvas workflow designer; Temporal/Elsa; microservices, Kafka/RabbitMQ; Citus/sharding; OpenSearch; ClickHouse; a landing-page and A/B marketing suite; full Gmail two-way sync (restricted scopes need a yearly CASA assessment); QuickBooks; omnichannel support routing; native mobile apps; autonomous AI agents. Also avoid Salesforce-style flex-column storage and per-tenant DDL (Part 8.5) (Part 12.3). | Each item has a trigger for when to revisit it in 12.3. |

### 13.2 What to take from each CRM (answer to question 10)

| CRM | Take this | Not this |
|---|---|---|
| **Zoho CRM** | Published automation **order of execution** and loop guards; Blueprint stage gating (Before/During/After transitions with stage time limits and escalations); assignment rules with online/shift checks; Kanban on any module; bring-your-own LLM key; transparent per-edition limit tables. | Splitting chat, help desk and marketing into separate products; round-robin that falls back to a default user instead of the next available one; assignment rules that skip manually created records. |
| **Odoo** | Single lead/opportunity table with a type flag (cheap conversion); **capacity-based round-robin** ordered by win probability; **naive-Bayes predictive scoring per team** (explainable, cheap); activity plans/chaining; email alias per team → lead; inbound webhook trigger URL per rule; integrated quote → invoice. | Cron-polled timers with up to 4-hour granularity; no retry or run history; "own documents" letting reps see unassigned leads. |
| **HubSpot** | Record page layout (left properties, centre timeline, right associations); **Own/Team/All** permission scopes; association labels; 90-day restore of deleted records; scoring with decay and the A1–C3 fit/engagement grid; documented webhook retry semantics; rotation-aware meeting links; unified inbox. | Onboarding fees and price cliffs; webhooks and custom code locked behind a separate hub; WhatsApp template caps. |
| **LeadSquared** | **Distribution Engine** (availability, calendars, quotas, SLA reassignment); Smart Views as work queues; **provider-agnostic WhatsApp/SMS/telephony connectors** with DLT awareness; field sales (check-in, geofence, offline); automation failure report with retry; India data residency. | "Contact your account manager" pricing; core objects (Opportunities, Accounts) as add-ons; per-user API keys instead of OAuth; single currency. |
| **Salesforce** | **Metadata-driven data model** (objects and fields as metadata, not DDL); **sharing model** (OWD → role hierarchy → rules → manual, with group-based share tables); stage metadata with forecast categories; collaborative forecasting; fault paths and failed-interview UI; Trust Layer pattern for AI. | MT_Data flex-column storage (solves a scale problem you do not have); admin complexity; 3-record merge limit; WhatsApp only via add-on. |
| **Freshsales** | Built-in phone with masking and recording; rotten-deal indicator; contacts in many accounts (up to 25); sequences with clear exit rules; summaries with sentiment. | Tiny automation limits (10 conditions, 5 actions); no workflow log or documented retries; no leads object; permanent merges. |

### 13.3 Common weaknesses (question 11) and the opportunities they create (question 12)

| Common weakness across the six | Who shows it (evidence) | Opportunity for your CRM |
|---|---|---|
| **Paywalls on core capability**: tier caps, onboarding fees, add-ons | HubSpot onboarding $1,500–$7,000 and Data Hub for webhooks; LeadSquared Opportunities/Accounts/Distribution as add-ons; Salesforce $195+ for mid-market; Zoho quotas per edition | Simple plans where leads, deals, routing, WhatsApp one-to-one and webhooks are **in the base plan**; meter only usage with real cost (messages, AI). |
| **WhatsApp and SMS treated as add-ons** | Salesforce Messaging add-on; Zoho no bulk/bots and no native SMS; HubSpot Pro+ with template caps; Odoo Enterprise-only | WhatsApp-first product: Embedded Signup, template manager, shared inbox, broadcast with opt-in tracking, per-tenant cost meter, ready for the Marketing Messages API migration. |
| **Automation you cannot observe or recover** | Odoo: no retry/history; Freshsales and Zoho: no documented per-run log or webhook retry | Every run logged step by step, with retries (backoff + jitter), dead-letter queue, replay, and alerts to admins (Part 10). |
| **Routing that ignores availability** | Salesforce has no native round-robin; Zoho falls back to a default user; HubSpot rotation needs paid seats; LeadSquared's good engine is a paid add-on | Availability-, shift-, capacity- and SLA-aware routing included, with reassignment on missed first response. |
| **Irreversible merges** | HubSpot, LeadSquared and Freshsales merges are permanent | Merge with an undo window, kept in the audit log. |
| **Ad platforms not told about lead quality** | HubSpot and Zoho lead sync does not keep the Meta Lead ID | Store `leadgen_id`/GCLID and push stage changes back to Meta CAPI and Google offline conversions. |
| **Opaque, metered AI** | Credits at HubSpot, Salesforce, LeadSquared, Freshworks; token-based at Zoho | Per-tenant AI budget visible to the admin, explainable scoring, bring-your-own-key option. |
| **India specifics are an afterthought for global vendors** | Only LeadSquared covers DLT, Indian telephony and portals deeply; Zoho/HubSpot/Salesforce rely on marketplace apps | DLT SMS, Exotel/Knowlarity, IndiaMART/99acres/JustDial capture, Tally and GST quotes, INR WhatsApp billing checks — built in. |
| **Complexity vs. shallowness** | Salesforce needs admins; Freshsales and LeadSquared lack forecasting and stage-history evidence | Simple defaults (HubSpot-style) with progressive disclosure to advanced rules; stage history and forecasting from day one. |
| **Thin or conflicting public documentation** | Conflicts in Zoho, HubSpot and Freshsales limits (Part 1) | Publish limits, retry policy and API behaviour openly; it is a sales argument with technical buyers. |

### 13.4 Further build decisions

These answers to architecture and build decisions support the fifteen answers above.

| # | Question | Answer | Evidence |
|---|---|---|---|
| 1 | Which competitor is the best reference model, and for what? | No single one. Copy **HubSpot** for simplicity and record-page UX, **Zoho** for breadth at low price and published workflow order and limits, **LeadSquared** for India-specific lead routing, telecalling and field sales, **Salesforce** for the data, sharing and multi-tenant metadata architecture, **Odoo** for transparent open-source mechanics (round-robin, naive-Bayes scoring) and **Freshsales** for built-in phone/email and simple AI. | Parts 2, 3, 4 |
| 2 | What is the minimum feature set needed to sell? | Category 1 in Part 5: tenant onboarding, roles with Own/Team/All scopes, leads with capture (web form, CSV, API, Meta Lead Ads), dedupe, round-robin, contacts/accounts, conversion, deals with Kanban and stage history, tasks and timeline, email and **WhatsApp one-to-one**, basic workflows, dashboards, search, audit, export. | Parts 5, 6 |
| 3 | Where can a new CRM credibly differentiate? | (a) Native WhatsApp (templates, inbox, bulk, cost meter) where every competitor gates it behind add-ons or higher plans; (b) availability- and SLA-aware routing, which is paid at LeadSquared and absent natively at Salesforce; (c) storing the Meta Lead ID for Conversions API for CRM, which HubSpot and Zoho do not do; (d) trustworthy automation with retries, a DLQ and a visible run log, which Odoo lacks; (e) merge with undo, where HubSpot, LeadSquared and Freshsales merges are permanent; (f) India specifics: DLT SMS, Exotel telephony, Tally, INR and GST. | Parts 1, 3, 4.1, 9.4 |
| 4 | Separate Lead object, or one Contact with a lifecycle stage? | Separate **Lead** object converting into Contact + Account + Deal (Zoho/Salesforce/Freshsales pattern), with an option to skip leads for B2C tenants. It keeps unqualified volume (ads, forms) out of the contact base and matches how Indian SMB sales teams work with lead lists. HubSpot's single-contact model is simpler but makes junk-lead cleanup harder. | Parts 2, 3.2, 6.3 |
| 5 | Is the current multi-tenancy approach safe, and which model should we use? | Keep **shared database, shared schema with a tenant column** (Microsoft's highest-density model) and plan a dedicated-DB stamp tier later. The current EF Core filter `!HasTenant \|\| x.CompanyId == CurrentTenantCompanyId` in `MiniCrmDbContext.cs` (lines 43–58) **fails open** when no tenant is set, so background jobs, webhooks or anonymous endpoints would read every tenant's rows. Fix it in Phase 1: fail-closed named filters, explicit audited `IgnoreQueryFilters(["Tenant"])` only for platform jobs, and PostgreSQL `FORCE ROW LEVEL SECURITY` with `set_config('app.tenant_id', …, true)` per transaction under a non-owner role. | Part 7.1 |
| 6 | How should custom fields be stored? | `jsonb` column per object + `field_definitions` metadata, validated in the app, GIN `jsonb_path_ops` index plus per-tenant partial expression indexes for hot fields. Reject EAV (join-heavy), flex columns (Salesforce's `MT_Data` approach solves a scale problem we do not have) and per-tenant DDL (an antipattern per Microsoft). | Part 8.5 |
| 7 | Build or buy the workflow engine? | **Build** a purpose-built engine on Postgres: outbox triggers, JSON rule tree shared with filters, idempotent executors, durable timer rows, Polly retries with step-level backoff, DLQ, run log, loop guards and per-tenant fairness. Revisit Temporal only for multi-week orchestrations. | Part 10 |
| 8 | Which background job and messaging stack? | Postgres transactional outbox with `FOR UPDATE SKIP LOCKED` workers in a separate Worker host; Quartz.NET (Apache-2.0) or Hangfire Open (LGPL) for recurring jobs; Wolverine (MIT) as an alternative. Avoid newly commercial MassTransit v9 and MediatR unless licensed. No broker until services are extracted. | Part 7.2, 7.3 |
| 9 | How should WhatsApp be integrated in a multi-tenant SaaS? | Become a Meta **Tech Provider** using **Embedded Signup**, so each tenant owns its WABA and pays Meta directly; Cloud API only (On-Prem sunset 23 Oct 2025); durable signed-webhook inbox with message-id dedupe; category-aware sender ready for the Marketing Messages API (Cloud API marketing sunset 13 Oct 2027); per-tenant cost meter (1,000 free service messages per number from 1 Oct 2026); INR WABA check (non-INR Indian accounts stop delivering 1 Jan 2027). | Parts 4.3, 9.3 |
| 10 | Which integrations should come first? | Website forms → CSV import → Meta Lead Ads → WhatsApp → Google Forms (Apps Script) → email (Graph/IMAP, Gmail send-only) → telephony (Exotel) → SMS (DLT, BYO) → calendar → Google Ads → payments (Razorpay) → public API/webhooks/Zapier → accounting (Zoho Books, Tally agent). Start long-lead verifications (Meta, Google OAuth, Microsoft publisher, Google Ads token) in Phase 1. | Parts 9, 12 |
| 11 | How should lead assignment work? | Rule-ordered assignment (first match wins) evaluated on `lead.created` before workflows; strategies: round-robin with a persisted pointer locked `FOR UPDATE`, load-balanced by open leads, territory, specific user; skip unavailable/out-of-hours users; daily caps; fallback queue; SLA-driven reassignment via workflow timers. | Parts 4.1, 10.8, 10.9 |
| 12 | How should permissions be modelled? | Five gates: tenant isolation (filter + RLS) → RBAC permission sets with Own/Team/All scopes → record predicate (owner, subordinates via `role_ancestors` closure table, teams, `record_shares` to principals) → field-level security from field definitions → resource-based checks for destructive actions. Start with HubSpot-style presets; add Salesforce-style sharing rules in the enterprise phase. | Parts 4.8, 7.3, 8.2 |
| 13 | Monolith or microservices, and when to extract? | Modular monolith now (module assemblies, schema per module, contracts, outbox, architecture tests). First extract a Worker host (same code, separate process), then outbound delivery, automation workers, search indexer and reporting pipeline, in that order, only on measured need. | Part 7.4 |
| 14 | How should reporting scale? | Three tiers: read-replica queries; per-tenant rollup tables updated from outbox events (not global materialised views); ClickHouse via CDC for large tenants. Monthly partitions on high-volume append-only tables. Stage history is mandatory from day one because funnel, velocity and forecast reports depend on it. | Parts 4.4, 4.7, 7.2, 8 |
| 15 | When and how should AI be added? | After clean activity and communication data exist (Phase 7), behind an **AI usage ledger** with per-tenant caps, because every competitor now meters AI (HubSpot Credits, Salesforce Flex Credits, Zoho tokens, LeadSquared Lumen credits, Freshworks sessions). Start with summaries, reply drafting and a transparent per-tenant naive-Bayes lead probability (Odoo's open-source approach), then assistants that act only with user confirmation. | Parts 1, 4.5, 5 (Category 5) |

### 13.5 Master CRM feature checklist

Tiers: **P0** = MVP (must ship to sell), **P1** = important (next), **P2** = advanced, **P3** = enterprise, **AI** = future AI. Items already present in the repository are marked "(exists)" and need hardening rather than building.

**Foundation (P0)**

- [ ] Fail-closed tenant query filters (named `Tenant` and `SoftDelete` filters)
- [ ] PostgreSQL RLS (`ENABLE` + `FORCE`) with transaction-local `app.tenant_id`; non-owner app role
- [ ] Explicit, audited platform bypass for system jobs
- [ ] Transactional outbox and Worker host
- [ ] Recurring job scheduler (Quartz.NET or Hangfire Open)
- [ ] Append-only audit log via SaveChanges interceptor
- [ ] RFC 9457 errors, ETag/If-Match, idempotency keys, keyset pagination
- [ ] OpenTelemetry tracing and tenant-enriched structured logs
- [ ] Edition limits and usage counters per tenant
- [ ] Backups with PITR and a tested restore

**Identity and access (P0–P1)**

- [ ] Tenant signup, organisation settings, user invitations (exists in part)
- [ ] JWT access + rotating refresh with reuse detection (exists; add reuse detection)
- [ ] MFA (TOTP) (P1)
- [ ] Roles with Own/Team/All scopes and permission sets
- [ ] Role hierarchy with closure table
- [ ] Teams and team membership
- [ ] Field-level security (P2)
- [ ] Sharing rules and manual shares (P2)
- [ ] SSO (SAML/OIDC) and SCIM (P3)
- [ ] IP allowlists and session policies (P3)

**Leads (P0–P1)**

- [ ] Lead CRUD with source, status, owner, tags (exists; extend)
- [ ] Source attribution (`source_detail`: UTM, form, ad, Meta lead id, GCLID)
- [ ] Hosted and embeddable web forms with CAPTCHA, honeypot, consent capture
- [ ] CSV/Excel import with mapping, dedupe preview and error file
- [ ] Duplicate prevention on normalised email and phone
- [ ] Merge with field-by-field choice and 30-day undo (P1)
- [ ] Round-robin assignment with skip-unavailable and fallback queue
- [ ] Load-balanced, capacity-capped, working-hours-aware routing (P1)
- [ ] Rule-based lead scoring with decay (P1)
- [ ] Lead conversion to contact + account + deal with mapping
- [ ] Follow-up SLA timers and escalation (P1)

**Contacts and accounts (P0–P2)**

- [ ] Contacts and accounts with associations
- [ ] Consent and opt-in status per channel with history
- [ ] Account hierarchy (P1)
- [ ] Contact-to-multiple-accounts relationships (P2)
- [ ] Custom objects with relations (P2)

**Deals and pipelines (P0–P2)**

- [ ] Multiple pipelines with ordered stages and probabilities
- [ ] Deal Kanban with drag-and-drop and optimistic concurrency (exists; extend)
- [ ] Append-only deal stage history
- [ ] Lost reasons and won/lost tracking
- [ ] Required fields per stage (stage gating) (P2)
- [ ] Rotting/stale deal indicators (P1)
- [ ] Products, line items and quotations with PDF (P1)
- [ ] Approvals for discounts (P2)
- [ ] Forecasting with categories and targets (P2)
- [ ] Multi-currency with dated rates (P3)

**Activities and productivity (P0–P1)**

- [ ] Tasks with reminders and due dates
- [ ] Unified activity timeline (exists; generalise to all record types)
- [ ] Notes and threaded comments with @mentions (exists)
- [ ] Call logging and meeting logging
- [ ] Global search across names, emails and phones
- [ ] Saved views and shared filter builder (P1)
- [ ] Bulk actions (P1)
- [ ] Calendar sync with Google and Microsoft (P1)
- [ ] Meeting booking links with round-robin (P2)
- [ ] Field-sales check-in/out and geotagging (P2)

**Communication (P0–P2)**

- [ ] WhatsApp Cloud API one-to-one via Embedded Signup (exists in part; extend)
- [ ] WhatsApp template library and 24-hour window handling
- [ ] WhatsApp cost meter and INR WABA onboarding check (P1)
- [ ] Email send with templates and logging
- [ ] Two-way email sync: Microsoft Graph, IMAP; Gmail send-only (P1)
- [ ] Click-to-call telephony (Exotel first) with recordings (P1)
- [ ] SMS with DLT template registry, BYO credentials (P1)
- [ ] Sequences/cadences across email, WhatsApp and tasks (P1)
- [ ] Unified inbox including Instagram and SMS (P2)
- [ ] WhatsApp bulk broadcasts with opt-in enforcement, Marketing Messages API ready (P2)
- [ ] Chatbot builder for WhatsApp/web (P2)
- [ ] Full Gmail two-way sync after CASA (P2)

**Automation (P0–P2)**

- [ ] Workflow v1: record triggers, conditions, field update, task, assign, notify, send template
- [ ] Published order of execution
- [ ] Durable timers, wait-for-event, business hours (P1)
- [ ] Retries with backoff, dead-letter queue, run log UI (P1)
- [ ] Loop prevention, per-record caps, tenant circuit breaker (P1)
- [ ] Workflow versioning with pinned runs (P1)
- [ ] Template gallery (P1)
- [ ] Sub-workflows and error branches (P2)
- [ ] Approval processes (P2)

**Marketing and support (P2)**

- [ ] Campaigns, members and multi-touch attribution
- [ ] Meta Conversions API for CRM stage events (P1)
- [ ] Meta Ads and Google Ads cost import for ROI
- [ ] Google Ads lead form webhook and GCLID offline conversions (P1)
- [ ] Tickets with SLA policies and canned responses
- [ ] Customer portal (P3)

**Reporting (P0–P2)**

- [ ] Role dashboards (exists; extend)
- [ ] Standard reports: lead source, response time, funnel, pipeline, rep activity
- [ ] Rollup tables for dashboards (P1)
- [ ] Report builder with cross-object joins and schedules (P1)
- [ ] Analytics store for large tenants (P3)

**Integrations and platform (P1–P3)**

- [ ] Public REST API with API keys/OAuth2 and OpenAPI docs (P1)
- [ ] Outbound webhooks (Standard Webhooks, retries, replay, SSRF guard) (P1)
- [ ] Zapier, Make and n8n apps (P2)
- [ ] Razorpay payment links (Stripe for international) (P2)
- [ ] Zoho Books sync (P2)
- [ ] Tally agent (P2)
- [ ] Xero and QuickBooks Online for non-Indian tenants (P3)
- [ ] Migration connectors from Salesforce, HubSpot, Zoho, Pipedrive (P2)

**Enterprise (P3)**

- [ ] Dedicated-database or regional stamp tier
- [ ] Sandbox tenants with metadata deploy
- [ ] Long-retention field history and audit export
- [ ] Territory management
- [ ] Field encryption with tenant keys (BYOK)
- [ ] Multi-company within a tenant
- [ ] White-label branding

**AI**

- [ ] AI usage ledger and per-tenant caps (prerequisite)
- [ ] Record and conversation summaries
- [ ] Email and WhatsApp reply drafting
- [ ] Per-tenant naive-Bayes lead probability
- [ ] Call transcription and summary, including Hindi and regional languages
- [ ] Deal risk and "gone cold" insights
- [ ] Natural-language search and reports
- [ ] Assistant that performs actions with user confirmation
- [ ] WhatsApp AI qualification agent with human handoff
- [ ] Business-card OCR into leads
- [ ] Anomaly alerts

### 13.6 Conclusion

The six CRMs share a core (leads, contacts, deals, activities, automation, reports) and differ mainly in how they gate it. Zoho and HubSpot compete on breadth and entry price, LeadSquared on Indian high-velocity sales operations, Salesforce on platform depth, Odoo on suite integration and Freshsales on built-in channels. The gaps a new CRM can fill are concrete and verified: WhatsApp is an add-on everywhere, smart routing is paid or missing, automation failures are invisible in Odoo, merges are permanent in three products, and two major vendors discard the Meta Lead ID that closes the ad-optimisation loop. The mini-CRM codebase already has a modern stack and several of the right patterns (composite tenant keys, durable WhatsApp inbox, optimistic concurrency, SignalR). Its most urgent task is not a feature: it is replacing the fail-open tenant filter with fail-closed filters and database-enforced RLS before any background processing is added. After that, the roadmap in Part 12 turns the existing foundation into a WhatsApp-first, automation-reliable CRM for Indian SMBs, with enterprise and AI capabilities layered on once the core data is clean.

---

## Appendix. Source index

Every URL cited in this report, grouped by vendor or topic (link text as used in the body). The underlying research notes in `research_notes/CRM competitor analysis and blueprint/` hold further sources (about 720 unique URLs in total), including pages consulted but not cited here. Research was carried out in December 2026; pricing and limits change frequently, so re-check any figure before a commercial decision.

### Zoho CRM

- [API limits](https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html)
- [Audit log FAQ](https://help.zoho.com/portal/en/kb/crm/faqs/audit-log/articles/audit-logs-3-2-2023)
- [Design Blueprint](https://help.zoho.com/portal/en/kb/crm/process-management/blueprint/articles/design-a-blueprint)
- [Kanban views](https://help.zoho.com/portal/en/kb/crm/customize-crm-account/managing-module-views/articles/kanban-views)
- [Zia Agents pricing](https://www.zoho.com/agents/pricing.html)
- [Zoho AI features](https://www.zoho.com/crm/ai-features-in-zoho-crm.html)
- [Zoho One channels](https://www.zoho.com/one/guides/channels.html)
- [Zoho WhatsApp](https://help.zoho.com/portal/en/kb/crm/connect-with-customers/business-messaging/articles/business-messaging-using-whatsapp-for-business-integration-with-zoho-crm)
- [Zoho comparison](https://www.zoho.com/crm/comparison.html)
- [Zoho duplicates](https://help.zoho.com/portal/en/kb/crm/manage-crm-data/duplication-management/articles/check-duplicate-records)
- [Zoho pricing](https://www.zoho.com/crm/zohocrm-pricing.html)
- [Zoho workflow rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/workflows/articles/configuring-workflow-rules)
- [assignment rules](https://help.zoho.com/portal/en/kb/crm/automate-business-processes/assignment-rules/articles/set-assignment-rules)
- [convert leads](https://help.zoho.com/portal/en/kb/crm/sales-force-automation/leads/articles/convert-leads)

### Odoo

- [Helpdesk SLA](https://www.odoo.com/documentation/19.0/applications/services/helpdesk/overview/sla.html)
- [Odoo 19 external API](https://www.odoo.com/documentation/19.0/developer/reference/external_api.html)
- [Odoo 19 notes](https://odoo.com/odoo-19-release-notes)
- [Odoo Phone](https://www.odoo.com/documentation/19.0/applications/productivity/phone.html)
- [Odoo WhatsApp](https://www.odoo.com/documentation/19.0/applications/productivity/whatsapp.html)
- [Odoo pricing](https://www.odoo.com/pricing)
- [base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py)
- [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- [crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml)
- [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)
- [lead mining](https://www.odoo.com/documentation/19.0/applications/sales/crm/acquire_leads/lead_mining.html)
- [lead scoring docs](https://www.odoo.com/documentation/19.0/applications/sales/crm/track_leads/lead_scoring.html)

### HubSpot

- [HubSpot](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- [HubSpot WhatsApp](https://knowledge.hubspot.com/inbox/connect-whatsapp-to-the-conversations-inbox)
- [HubSpot associations](https://knowledge.hubspot.com/object-settings/create-and-use-association-labels)
- [HubSpot catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog)
- [HubSpot manage duplicates](https://knowledge.hubspot.com/records/manage-duplicate-records)
- [HubSpot news](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete)
- [HubSpot pricing](https://www.hubspot.com/pricing/crm)
- [HubSpot rotation](https://knowledge.hubspot.com/workflows/assign-and-rotate-record-owners-using-workflows)
- [KB credits](https://knowledge.hubspot.com/account-management/understand-hubspot-credits-and-billing)
- [Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual)
- [Revenue Hub news](https://www.hubspot.com/company-news/introducing-revenue-hub-quote-to-cash-finally-in-one-place)
- [Sales](https://www.hubspot.com/pricing/sales/enterprise?products=sales-hub-professional_1&term=annual)
- [Service pricing](https://www.hubspot.com/pricing/service/enterprise?term=annual)
- [Spotlight](https://www.hubspot.com/spotlight)
- [custom code](https://developers.hubspot.com/docs/api/workflows/custom-code-actions)
- [forecast](https://knowledge.hubspot.com/forecast/set-up-the-forecast-tool)
- [lead scoring](https://knowledge.hubspot.com/scoring/understand-the-lead-scoring-tool)
- [permissions guide](https://knowledge.hubspot.com/user-management/hubspot-user-permissions-guide)
- [pipelines](https://knowledge.hubspot.com/object-settings/set-up-and-customize-pipelines)
- [restore](https://knowledge.hubspot.com/records/restore-deleted-records)
- [scheduling pages](https://knowledge.hubspot.com/meetings-tool/create-and-edit-scheduling-pages)
- [usage guidelines](https://developers.hubspot.com/docs/developer-tooling/platform/usage-guidelines)
- [webhooks guide](https://developers.hubspot.com/docs/api-reference/latest/webhooks/guide)
- [webhooks in workflows](https://knowledge.hubspot.com/workflows/how-do-i-use-webhooks-with-hubspot-workflows)

### LeadSquared

- [API host](https://apidocs.leadsquared.com/api-host/)
- [Async API](https://apidocs.leadsquared.com/async-api/)
- [Converse](https://help.leadsquared.com/leadsquared-converse/)
- [LeadSquared](https://help.leadsquared.com/access-limits-of-features/)
- [LeadSquared](https://help.leadsquared.com/leadsquared-whatsapp-integration-with-whatsapp-cloud-api/)
- [LeadSquared DE](https://help.leadsquared.com/distribution-engine/)
- [LeadSquared Object Types](https://help.leadsquared.com/object-types-feature-guide/)
- [LeadSquared UTM](https://help.leadsquared.com/capturing-utm-parameters/)
- [LeadSquared WhatsApp connector](https://help.leadsquared.com/whatsapp-business-messaging-connector/)
- [LeadSquared opportunity types](https://help.leadsquared.com/opportunity-types-configuration/)
- [LeadSquared tasks](https://help.leadsquared.com/tasks-feature-guide/)
- [Lumen](https://help.leadsquared.com/leadsquared-lumen/)
- [Marketing pricing](https://www.leadsquared.com/marketing-automation-pricing/)
- [Marvin EOL](https://help.leadsquared.com/news/marvin-end-of-life/)
- [NextGen](https://help.leadsquared.com/leadsquared-nextgen-new-web-experience/)
- [Notespark](https://help.leadsquared.com/notespark-feature-overview/)
- [SIERA builder](https://help.leadsquared.com/siera-report-builder/)
- [SLA config](https://help.leadsquared.com/service-crm/service-level-agreement-sla-configuration/)
- [SMS connectors India](https://help.leadsquared.com/leadsquared-sms-connectors-india/)
- [Sales CRM pricing](https://www.leadsquared.com/sales-crm-pricing/)
- [Smart Views](https://help.leadsquared.com/smart-views-feature-guide/)
- [automation actions](https://help.leadsquared.com/automation-actions-custom/)
- [automation home](https://help.leadsquared.com/automation-home/)
- [engagement scoring](https://help.leadsquared.com/lead-engagement-scoring/)
- [failure report](https://help.leadsquared.com/automation-failure-report/)
- [geofencing](https://help.leadsquared.com/leadsquareds-geofencing/)
- [lead scoring](https://help.leadsquared.com/how-does-lead-scoring-work/)
- [merge](https://help.leadsquared.com/how-to-merge-leads-in-your-leadsquared-account/)
- [methods](https://help.leadsquared.com/distribution-methods-in-distribution-engine/)
- [quality criteria](https://help.leadsquared.com/lead-quality-criteria/)
- [rate limits](https://apidocs.leadsquared.com/rate-limits/)
- [security summary](https://help.leadsquared.com/summary-of-leadsquared-security-features/)
- [telephony](https://help.leadsquared.com/leadsquared-telephony-feature-overview/)
- [triggers](https://help.leadsquared.com/triggers-lead-automation/)

### Salesforce

- [API limits](https://developer.salesforce.com/docs/platform/salesforce-app-limits-cheatsheet/guide/salesforce-app-limits-platform-api.html)
- [Agentforce pricing](https://www.salesforce.com/agentforce/pricing/)
- [Apex governor limits](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_gov_limits.htm)
- [Collaborative Forecasts](https://help.salesforce.com/s/articleView?id=sf.forecasts3_intro.htm&type=5)
- [Einstein Lead Scoring](https://help.salesforce.com/s/articleView?id=sf.einstein_sales_els_requirements.htm&type=5)
- [Einstein Trust Layer](https://help.salesforce.com/s/articleView?id=ai.generative_ai_trust_layer.htm&type=5)
- [Omni-Channel routing](https://help.salesforce.com/s/articleView?id=sf.omnichannel_routing_configurations.htm&type=5)
- [Sales pricing](https://www.salesforce.com/sales/pricing/)
- [Salesforce Flow fault handling](https://help.salesforce.com/s/articleView?id=sf.flow_build_logic_fault.htm&type=5)
- [Salesforce activities](https://help.salesforce.com/s/articleView?id=sf.activities.htm&type=5)
- [Salesforce architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- [Salesforce assignment rules](https://help.salesforce.com/s/articleView?id=sf.customize_leadrules.htm&type=5)
- [Salesforce campaigns](https://help.salesforce.com/s/articleView?id=sf.campaigns_influence_customizable.htm&type=5)
- [Salesforce editions news](https://www.salesforce.com/news/stories/salesforce-simplifies-editions-2026/)
- [Salesforce reports](https://help.salesforce.com/s/articleView?id=sf.reports_limits.htm&type=5)
- [Salesforce stages](https://help.salesforce.com/s/articleView?id=sf.customize_oppstages.htm&type=5)
- [Trailhead WhatsApp](https://trailhead.salesforce.com/content/learn/modules/whatsapp-for-service-cloud/get-started-with-whatsapp)
- [historical trending](https://help.salesforce.com/s/articleView?id=sf.reports_historical_concepts.htm&type=5)
- [matching methods](https://help.salesforce.com/s/articleView?id=sf.matching_rules_matching_methods.htm&type=5)
- [opportunity history](https://help.salesforce.com/s/articleView?id=sf.reports_opportunity_history.htm&type=5)
- [order of execution](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_triggers_order_of_execution.htm)
- [record access under the hood](https://developer.salesforce.com/docs/platform/salesforce-record-access-under-the-hood/guide/uth-arch.html)
- [report types](https://help.salesforce.com/s/articleView?id=sf.reports_defining_report_types.htm&type=5)
- [sharing architecture](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)

### Freshworks / Freshsales

- [API docs](https://developers.freshworks.com/crm/api/)
- [Freshdesk integration](https://crmsupport.freshworks.com/support/solutions/articles/50000002457-how-to-integrate-freshsales-with-freshdesk-)
- [Freshsales Freddy summaries](https://crmsupport.freshworks.com/support/solutions/articles/50000010085-how-to-use-freddy-powered-summaries-in-freshsales-)
- [Freshsales calendar sync](https://crmsupport.freshworks.com/support/solutions/articles/50000008780-calendar-sync)
- [Freshsales hierarchy](https://crmsupport.freshworks.com/support/solutions/articles/50000008694-account-hierarchy)
- [Freshsales merge](https://crmsupport.freshworks.com/support/solutions/articles/50000002374-how-to-merge-contacts-)
- [Freshsales pricing](https://www.freshworks.com/crm/pricing/)
- [Freshworks AI guide](https://www.freshworks.com/sales/ai-guide/)
- [Suite pricing](https://www.freshworks.com/crm/suite/pricing/)
- [WhatsApp onboarding](https://crmsupport.freshworks.com/support/solutions/articles/50000004446-integrating-your-whatsapp-business-account)
- [auto-assign](https://crmsupport.freshworks.com/support/solutions/articles/50000002703-how-to-auto-assign-records-to-users-sales-owners-)
- [community thread](https://community.freshworks.com/freshsales-11250/leads-on-december-2022-27311)
- [custom field limits](https://crmsupport.freshworks.com/support/solutions/articles/50000002390-what-are-custom-field-limits-)
- [features](https://www.freshworks.com/crm/features/)
- [forecasting](https://crmsupport.freshworks.com/support/solutions/articles/50000002881-how-to-predict-revenue-from-your-team-)
- [roles](https://crmsupport.freshworks.com/support/solutions/articles/50000002412-how-to-configure-roles-and-manage-user-permissions-)
- [workflows](https://crmsupport.freshworks.com/support/solutions/articles/50000002143-how-to-configure-a-workflow-)

### Third-party reviews and pricing aggregators

- [G2](https://www.g2.com/products/zoho-crm/pricing)
- [MyOperator](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026)

### Integrations and regulation

- [Access levels](https://developers.google.com/google-ads/api/docs/api-policy/access-levels)
- [Apple MPP](https://support.apple.com/guide/iphone/use-mail-privacy-protection-iphf084865c7/ios)
- [Apps Script triggers](https://developers.google.com/apps-script/guides/triggers/installable)
- [CAPI for CRM](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration)
- [Calendar push](https://developers.google.com/calendar/api/guides/push)
- [Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api)
- [Exotel](https://developer.exotel.com/api/make-a-call-api)
- [Explorer blog](https://developers.google.com/ads/blog/posts/2025/10/explorer-access-is-now-available-for)
- [Forms push notifications](https://developers.google.com/workspace/forms/api/guides/push-notifications)
- [Gmail push](https://developers.google.com/gmail/api/guides/push)
- [Gmail sender guidelines](https://support.google.com/a/answer/81126)
- [Google less secure apps](https://support.google.com/accounts/answer/6010255)
- [Graph subscription](https://learn.microsoft.com/en-us/graph/api/resources/subscription?view=graph-rest-1.0)
- [Graph webhooks](https://developers.facebook.com/docs/graph-api/webhooks/getting-started)
- [IG messaging](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api)
- [Infobip](https://www.infobip.com/docs/essentials/asia-registration/dlt-registration)
- [Intuit FAQ](https://developer.intuit.com/app/developer/qbo/docs/get-started/partner-faq)
- [MeitY](https://www.meity.gov.in/data-protection-framework)
- [Meta blog](https://developers.facebook.com/blog/post/2026/10/21/sunsetting-marketing-messages-on-the-cloud-api/)
- [Meta: find the Lead ID](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration/how-to-find-the-lead-id)
- [On-Prem sunset](https://developers.facebook.com/docs/whatsapp/on-premises/sunset)
- [Opt-in](https://developers.facebook.com/docs/whatsapp/overview/getting-opt-in)
- [Razorpay](https://razorpay.com/blog/razorpay-payment-gateway-pricing-explained/)
- [Razorpay webhooks](https://razorpay.com/docs/webhooks/)
- [Restricted scopes](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification)
- [Retrieving leads](https://developers.facebook.com/docs/marketing-api/guides/lead-ads/retrieving)
- [SES pricing](https://aws.amazon.com/ses/pricing/)
- [SES what's new](https://aws.amazon.com/about-aws/whats-new/2026/07/amazon-ses-pricing-plans/)
- [TRAI 18-11-2025](https://trai.gov.in/sites/default/files/2025-11/Directions_18112025_0.PDF)
- [TRAI 20-08-2024](https://trai.gov.in/sites/default/files/Direction_20082024.pdf)
- [Tally XML](https://help.tallysolutions.com/developer-reference/integration-using-xml-interface/)
- [Tech Provider](https://developers.facebook.com/docs/whatsapp/solution-providers/get-started-for-tech-providers)
- [Templates](https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates)
- [Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
- [Twilio India SMS](https://www.twilio.com/en-us/sms/pricing/in)
- [Twilio India guidelines](https://www.twilio.com/en-us/guidelines/in/voice)
- [Upload clicks](https://developers.google.com/google-ads/api/docs/conversions/upload-clicks)
- [Webhook implementation](https://developers.google.com/google-ads/webhook/docs/implementation)
- [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing)
- [Xero pricing](https://developer.xero.com/pricing)
- [Zapier](https://docs.zapier.com/platform/publish/integration-publishing-requirements)
- [Zoho Books API](https://www.zoho.com/books/api/v3/introduction/)
- [messaging limits](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits)
- [reCAPTCHA](https://developers.google.com/recaptcha/docs/v3)
- [solution providers](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/overview/)

### Architecture, .NET and PostgreSQL

- [ASP.NET Core rate limiting](https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit)
- [Azure multitenant storage](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/storage-data)
- [Duende Community Edition](https://duendesoftware.com/products/communityedition)
- [EF Core 10 what's new](https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-10.0/whatsnew)
- [Hangfire pricing](https://www.hangfire.io/pricing/)
- [JsonLogic](https://jsonlogic.com/)
- [MassTransit v9](https://masstransit.massient.com/introduction/v9-announcement)
- [NCalc](https://github.com/ncalc/ncalc)
- [PgBouncer features](https://www.pgbouncer.org/features.html)
- [Polly retry](https://www.pollydocs.org/strategies/retry.html)
- [PostgreSQL RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [PostgreSQL UUID functions](https://www.postgresql.org/docs/current/functions-uuid.html)
- [SELECT … FOR UPDATE](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)
- [SignalR auth](https://learn.microsoft.com/aspnet/core/signalr/authn-and-authz)
- [Standard Webhooks spec](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md)
- [Temporal .NET timers](https://docs.temporal.io/develop/dotnet/workflows/timers)

### Angular front end

- [Angular releases](https://angular.dev/reference/releases)
- [CDK drag-drop](https://material.angular.dev/cdk/drag-drop/overview)
- [CDK scrolling](https://material.angular.dev/cdk/scrolling/overview)
- [Deferrable views](https://angular.dev/guide/templates/defer)
- [NgRx SignalStore](https://ngrx.io/guide/signals/signal-store)
- [Ninja Squad: Angular 22](https://blog.ninja-squad.com/2026/06/03/what-is-new-angular-22.0)
- [Signal Forms guide](https://angular.dev/guide/forms/signals)

### Repository files referenced

- `backend/src/MiniCRM.Infrastructure/Data/MiniCrmDbContext.cs` (tenant query filters, lines 43–58; verified)
- `backend/src/MiniCRM.Application/Common/Interfaces/ITenantContext.cs` (`HasTenant` definition)
- `docs/DECISIONS.md` (ADR 001, application-enforced tenancy) and `docs/DATABASE.md`, as summarised in the architecture notes
