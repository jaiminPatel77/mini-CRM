# LeadSquared — Feature Dossier for a Competing Multi-Tenant CRM (as of Dec 2026)

Method note: Sources are LeadSquared's own help center (help.leadsquared.com, many articles stamped "Updated" in Sep–Nov 2026), API docs (apidocs.leadsquared.com), and pricing pages on leadsquared.com, fetched on 2026-12-07. WebFetch got HTTP 403 on these sites, so the pages were pulled with curl and converted to text. "Verified" means it is stated on an official page cited inline. "Inferred" items are marked in the Inferences subsections. Pricing-table check marks (which plan includes which feature) did not come through in the text extraction, so plan-by-feature mapping is partial. Where an article says "paid feature, contact your account manager", treat the feature as a separately licensed add-on that is not in base plans.

Packaging labels used below: **Native** = core platform; **Native-paid** = first-party module enabled on request or for an extra fee; **Connector** = an Apps Marketplace app (Apps>Apps Marketplace) that LeadSquared builds; **3P** = needs a third-party provider account (BSP, telephony, SMS, payment).

---

## Q1. Pricing, plans and packaging

### Takeaway
As of Dec 2026, the public INR pricing lists Sales CRM in two plans only: **Sales Pro ₹2,500/user/mo** and **Sales Super ₹5,000/user/mo**, both billed annually. Marketing Automation is priced **per account**: Marketing Pro ₹90,000 and Marketing Super ₹149,000, billed annually, with 2 users. "Lite" is not on the current official page. Most advanced capabilities (Distribution Engine, Opportunities, Accounts, Object Types, Service CRM, SIERA analytics, Converse, Chatbot, WhatsApp, telephony, portals) are sold as add-ons on top of the plans.

### Cited Findings
- Sales CRM pricing: Sales Pro ₹2,500 user/mo billed annually, "Essential tools for streamlined sales management"; Sales Super ₹5,000 user/mo billed annually — [LeadSquared Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/)
- Sales plan limits, Pro vs Super: email inclusions 50,000 vs 100,000; storage 2GB + 20MB per user vs 10GB + 20MB per user; contacts unlimited on both; permission templates 7 vs unlimited; Build-Your-Own-Report (BYOR) 2 vs 5 per user; Mavis DB 200 MB vs 1 GB; webhooks 3 vs 30; Converse + Chatbot 500 vs 2,000 (unit not stated, presumably sessions); Document Designer 1,000 vs 2,000; workflow automation "Unlimited"; automation types "Basic" vs "Basic + Advanced" — [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/)
- Sales plan feature rows: Lead Quality & Engagement Scoring, Duplication Blocking, Basic & Advanced Lead Distribution, Merge Leads, Object Types, Account Management, Opportunity Management/Collaboration/Types, Smart Views, Quote Creation and Management, Check-in/Check-out tracking, Lead/Opportunity Assignment Quotas, Holiday Calendar, Workday Management, Reporting Manager, Sales Groups, API Framework, Apps Marketplace, ISO 27001 and SOC 2 Type 2 compliance, Audit Logs, Batch Jobs, LAPPS. Items marked "*optional add-on" include Portals, Sandbox, Email Parser (AI-powered), Ace, Data Reader End Point, LeadSquared Analytics Platform, plus mobile add-ons CASA, Journeys, Territory Management, Location Insights and White-labelled app — [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/)
- Mobile CRM rows on the Sales pricing page: Check-in/Check-out, Offline Mode, Leads Near Me, Activity Geo-fencing, Task Geo-fencing, Mobile Cloud Calling, Speech to Text Conversion, Image to Text Capture — [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/)
- Marketing Automation: Marketing Pro ₹90,000 per account and Marketing Super ₹149,000 per account, billed annually; Users 2 and 2; email inclusions 100,000/month vs 250,000/month; Converse + Chatbot sessions 1,000 vs 2,000; BYOR 25 vs 50; storage 2GB+20MB/user vs 10GB+20MB/user — [Marketing Automation Pricing](https://www.leadsquared.com/marketing-automation-pricing/) (also served at [leadsquared.com/pricing](https://www.leadsquared.com/pricing/))
- Pricing FAQ: if usage exceeds plan limits, the customer is notified and can upgrade, or LeadSquared will "discuss the possible options". Payment by credit card or offline by arrangement. Data centres in India, US and Singapore. Special pricing for select startups — [Pricing FAQ](https://www.leadsquared.com/pricing/)
- No Service CRM pricing page was found (leadsquared.com/service-crm-pricing/ returned 404). Service CRM is "a paid product… contact your account manager" — [Service CRM Feature Overview](https://help.leadsquared.com/service-crm/service-crm-feature-overview/)
- An "Enterprise" plan tier is referenced in docs: Lead Field Audit is "available only on the Enterprise and Super plans" — [Lead Field Audit](https://help.leadsquared.com/lead-field-audit/)
- Third-party USD figures (not official): Lite $25, Pro $50, Super $100 per user/month billed annually, with "Ultimate" as a custom quote. One review says it checked these on the LeadSquared pricing page on 2026-05-31 — [SaaSRat review](https://saasrat.com/products/leadsquared); [Codatis](https://codatis.com/product/leadsquared/). A reseller lists lower prices — [Stackingo](https://www.stackingo.com/post/leadsquared-sales-crm-pricing). These contradict the current official INR page, which has no Lite.
- API rate limits differ by plan: Pro allows 10,000 calls/day plus 1,000 per user/day (max 250,000/day), at 10 calls per 5 sec (bulk APIs: 5 per 5 sec). Super allows 100,000/day plus 1,000 per user/day (max 1M/day), at 20 calls per 5 sec (bulk APIs: 10 per 5 sec) — [API Rate Limits](https://apidocs.leadsquared.com/rate-limits/)
- WhatsApp pricing: "Set-up fees & per-message costs vary from country to country and also depend on the type of message" (contact sales) — [WhatsApp Business Messaging Connector](https://help.leadsquared.com/whatsapp-business-messaging-connector/)
- Lumen Copilot (AI) runs on credits: Knowledge Query 1 credit per response, CRM Action 4 credits, Reporting & Insights 10 credits per analysis. Credits are charged only for completed requests — [Lumen Copilot](https://help.leadsquared.com/leadsquared-lumen/)

### Inferences
- The model is per-seat base plus paid modules plus consumption (email inclusions, Converse sessions, AI credits, Document Designer generations, Mavis DB storage, webhooks count, API quotas). Many "contact your account manager" gates mean the true list price is hidden for most of the high-value features.
- "Lite" seems to have been removed from the official INR page by Dec 2026, or is no longer shown there. Treat the USD $25/$50/$100 figures as unverified or legacy.

### Gaps
- No official USD price list was found (leadsquared.com/us/pricing returned 404).
- Add-on prices are unpublished for Distribution Engine, Opportunities, Accounts, Object Types, SIERA, Service CRM, Notespark, Invorto, Chatbot, Converse, portals, and connector fees.
- The rupee value of a Lumen credit is not published.
- Per-plan check marks were lost in extraction, so it is unknown exactly which rows are Pro vs Super.

---

## Q2. A. Leads: capture, dedupe, merge, distribution, scoring, stages, ownership, tasks, nurturing

### Takeaway
The lead is the core record. Leads are deduplicated by up to **3 unique fields**; Email, Phone and Mobile are unique by default. Capture covers forms, landing pages, API (sync and async), CSV, portals, email parsing and many India-specific marketplace connectors. Distribution has two tiers: (1) the "Distribute Lead" card in Automation (round-robin, plus quotas and check-in filtering) and (2) the paid NextGen **Distribution Engine**, a rule engine with round-robin, weighted, load-balanced and ACE-performance methods plus availability, schedules, queues and SLA-based reassignment. Scoring comes in three kinds: lifetime Lead Score, a time-windowed Engagement Score, and a 0–10 Lead Quality Score.

### Cited Findings
**Lead model, capture and fields**
- A lead is created only when at least one unique lead field is present. Capture channels: form widgets, landing pages, manual entry, CSV import, APIs, portals, third-party marketplaces (MagicBricks, Sulekha, CommonFloor), email inboxes, external CRMs, chat tools — [Lead Management Feature Overview](https://help.leadsquared.com/lead-management-feature-guide/)
- Custom lead field properties: data type, Show As (textbox/textarea), max length 256 chars, Is Mandatory, Show in Import, Use in Lead Clone, Show in Quick Add, Include in Quick Search, Include in Mail Merge, Lock after Create (non-admins cannot edit after creation), Mask Value (dots while typing, for Text/Number/Email/Phone/Website/Date). Sections: Lead Details, Additional Details, Hidden — [Lead Management Feature Overview](https://help.leadsquared.com/lead-management-feature-guide/)
- Limits: 75 custom lead fields (raisable); 50 activity fields per activity type (extend with Custom Field Sets); 20 active and 5 inactive lead stages; 3 unique lead fields (not raisable); 5 object types (raisable); 3 unique fields per object type; 20 grid columns; 20 quick filters per user — [Access Limits of Features](https://help.leadsquared.com/access-limits-of-features/)

**Duplicate detection and uniqueness**
- Email, Phone and Mobile are unique by default (for accounts created after 13 Nov 2017). A maximum of 3 unique fields; only custom fields can be newly marked unique; a field can be marked unique only once a day. Text fields can take validation formats: PAN, Aadhaar, SSN, or a custom regex. Fields can also be marked as a "Search Key" — [How to Make a Custom Field Unique](https://help.leadsquared.com/how-to-make-a-custom-field-unique-in-your-leadsquared-application/)
- "Phone Control" input standardises the phone format with a mandatory country code and min/max digits. When marking phone unique, "If Not Provided" either throws an error or applies a default country code. A field cannot be made unique while duplicate values exist; you must merge first — [Avoid Creating Duplicate Leads](https://help.leadsquared.com/avoid-creating-duplicate-leads/)
- There is a "List of Duplicate Leads" report that filters by company, email, phone or mobile and merges from the report — [Avoid Creating Duplicate Leads](https://help.leadsquared.com/avoid-creating-duplicate-leads/)
- Opportunity dedupe rules are set per opportunity type: AND-only conditions on opportunity fields plus a mandatory lead-identifier condition using @mail-merge. Duplicates are posted as activities on the Opportunity Details page — [Opportunity Duplicate Detection](https://help.leadsquared.com/opportunity-duplicate-detection/)

**Merge**
- Manual merge: up to 20 leads at a time. You pick a master lead (it keeps read-only fields such as Created On/By) and pick field values from any of the leads. Opportunities, activities, tasks and notes move to the master. Other leads are deleted and the merge cannot be undone. A merge activity is logged. Requires full edit access to lead fields — [Merge Leads](https://help.leadsquared.com/how-to-merge-leads-in-your-leadsquared-account/)
- Automation merge: the "Merge Lead" action must follow an "If Lead Exists" condition. Parent is either the lead found by If-Exists or the triggering lead. Merge By is either Overwriting (all, only empty, or selected fields) or Appending. An optional webhook posts the data — [Lead Automation Actions – Merge Leads](https://help.leadsquared.com/lead-automation-actions-merge-leads/)

**Import**
- CSV only. Default 25,000 rows per import, raisable to 300,000 (may cost extra). File size 10MB default, 100MB max. Duplicate handling: Ignore (default), Overwrite (options: only if valid email; do not update owner; do not create new leads), or Update empty fields. Prospect ID is accepted as a key. Owner and lead source are chosen during import. Account Type/Name can be mapped — [How to Import Leads](https://help.leadsquared.com/how-to-import-leads/); [Max Import](https://help.leadsquared.com/what-is-the-maximum-number-of-leads-i-can-import/); [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- Export: 100,000 leads default, 500,000 max. Bulk update: 25,000 leads. Static list: 400,000 leads max — [Access Limits](https://help.leadsquared.com/access-limits-of-features/)

**Capture connectors (Connector; most marked paid)**
- Facebook/Instagram Lead Ads: real-time sync of LeadGen forms, up to 50 forms by default (raisable). Paid feature — [Facebook Lead Ads Connector](https://help.leadsquared.com/facebook-lead-ads-connector/)
- 99acres: real-time (LeadSquared generates a webhook URL that you paste into 99acres) or periodic pull using credentials. Paid — [99acres](https://help.leadsquared.com/integrate-99acres-with-leadsquared/)
- Shiksha.com: real-time via a LeadSquared-generated webhook URL that Shiksha configures. Paid — [Shiksha.com](https://help.leadsquared.com/integrate-shiksha-com-with-leadsquared/)
- IndiaMART: periodic pull using the IndiaMART v2 CRM key, default every 3 hours (configurable). Pulls leads, activities and tasks. Paid — [IndiaMART](https://help.leadsquared.com/integrate-indiamart-with-leadsquared/)
- Other lead-capture connectors listed in the help sitemap include Google Ads lead forms, JustDial, MagicBricks, Housing.com, Sulekha, TradeIndia, CommonFloor, QuikrHomes, Bayut and Property Finder (UAE), Typeform, Jotform, Google Forms, WP Forms, Elementor, CF7, Unbounce, Mailparser, and WhatsApp contact capture — [help.leadsquared.com sitemap](https://help.leadsquared.com/post-sitemap.xml) (e.g., [Google Ads Lead Form](https://help.leadsquared.com/google-ads-lead-form-connector/), [JustDial](https://help.leadsquared.com/integrate-justdial-with-leadsquared/))
- Generic capture: Universal Data Sync (UDS, formerly Universal Lead Capture) is a paid no-code integration builder (Apps > Flows > Actions) with triggers on LeadSquared events, custom triggers, schedules or on-demand; key or OAuth auth; queued processing; return-response cards; logs and alerts with retry. Limits depend on plan (max apps, flows, return requests/day and per 5 sec) — [UDS](https://help.leadsquared.com/universal-data-sync-uds-no-code-integration-platform/); [UDS Plan Details](https://help.leadsquared.com/universal-data-sync-uds-plan-details/)
- WhatsApp inbound messages can auto-create leads ("Allow Lead Generation on incoming message", with a Lead Source setting) — [WhatsApp Connector](https://help.leadsquared.com/whatsapp-business-messaging-connector/)
- UTM capture on LeadSquared landing pages/forms: utm_source maps to Lead Source, utm_medium to Source Medium, utm_campaign to Source Campaign, and utm_content to Source Content automatically. Other utm_* parameters need custom fields named utm* (for example mx_utm_term) — [Capturing UTM Parameters](https://help.leadsquared.com/capturing-utm-parameters/)

**Distribution — automation card (Native)**
- Automation actions: Distribute Lead, Distribute Opportunity, Distribute Activity, Distribute Task. Place the distribute action before any owner-dependent action — [Automation Actions – Sales Execution](https://help.leadsquared.com/automation-actions-sales-execution/)
- The automation Distribute Lead card supports round-robin to users, groups or user properties. An "Availability Status" section appears if check-in/out is enabled. Per-user quota is set via "Customize Lead quota at user level" — [Lead distribution tag archive](https://help.leadsquared.com/tag/lead-distribution/) (from search snippet; page not fully read)
- Lead Assignment Quota: daily, weekly or monthly caps at role level (applies to both manual and automated distribution) or user level (selected in the Distribute Lead card) — [Lead Assignment Quota](https://help.leadsquared.com/lead-assignment-quota/)
- Zip-based distribution app (licensed): a CSV maps zip codes to user emails, round-robin applies within each zip, and "radial search" falls back to the nearest zip (default on for India). Invoked through webhook, rules or automation — [Zip Based Lead Distribution](https://help.leadsquared.com/zip-based-lead-distribution/)

**Distribution Engine (Native-paid, NextGen only; article updated 30 Nov 2026)**
- Assigns Objects (e.g., Leads, custom objects), Opportunities and Tasks. It is paid and "available only on NextGen" — [Distribution Engine](https://help.leadsquared.com/distribution-engine/)
- Rules have 4 steps: (1) Rule Criteria: record type, entry event (Object Created/Updated, Activity Created/Updated on Object, Opportunity/Task Created on Object, Object Added to List, Opportunity Import, Task create/update), AND/OR/grouped criteria, and entry hours. (2) Select Users: Manual (static, or dynamic by user properties), Teams, Sales Groups, or ACE performance. (3) Method: Round Robin, Weighted or Load Balanced. (4) Fallback and SLA — [Distribution Engine](https://help.leadsquared.com/distribution-engine/)
- Rules are evaluated in priority order and the first match wins. Rules are either Global or Team-Specific. Two trigger modes: Entity Trigger (default) or Automation Trigger, where a "Send to Distribution Engine" card pauses the automation until a callback arrives; after a 10-minute timeout the record goes to the card's default user — [Distribution Engine](https://help.leadsquared.com/distribution-engine/)
- Availability conditions: require check-in, require "Available" status, respect Workday template, respect Holiday calendar, respect Leave Tracker. Each must be enabled under Settings > Additional Settings — [Distribution Engine](https://help.leadsquared.com/distribution-engine/)
- SLA: you choose a First Response Action (Activity Added, Task Completed, Stage Change, Field Change) and a time. On breach the record goes either to the next available user (fresh timer, up to "Max Re-assign Attempts", default 3) or to the default user — [Distribution Engine](https://help.leadsquared.com/distribution-engine/)
- Assignment quotas map a user field to a per hour/day/week/month cap. Queues for after-hours records release in FIFO or LIFO order. There is a dashboard (records created/assigned, success rate, unassigned count, rule match, method split), assignment logs, and fallback reasons. Permissions are set via permission templates (global vs team; view/create/edit/delete; which rule parts can be modified) — [Distribution Engine](https://help.leadsquared.com/distribution-engine/)
- Method mechanics: the cycle never resets daily, and unavailable users are skipped and rejoin later. Weighted is an interleaved weighted round-robin (A3/B2/C1 runs as A>B>C>A>B>A). Group weights work at two levels (between groups, then round-robin inside each group). Category-based weights use a dropdown user field. Load Balanced uses either "Assignment Count" (lowest count over a calibration period, with catch-up for late joiners) or "Current Workload" (open records in selected stages). Ties fall back to round-robin — [Distribution Methods in Distribution Engine](https://help.leadsquared.com/distribution-methods-in-distribution-engine/)

**Scoring and prioritisation (Native; Lead Quality & Engagement Scoring appear on the Sales plans)**
- Lead Score is the cumulative sum of activity scores (core and custom activities, positive or negative, e.g. Email Open +2, Unsubscribe −20). Scores are set in Settings > Leads > Core Activities and Scores, and per custom activity type — [How Does Lead Scoring Work](https://help.leadsquared.com/how-does-lead-scoring-work/)
- Engagement Score is the sum of selected activities' points within a window of up to 366 days, filtered by lead stage and recomputed about hourly. Lead Quality Score is 0–10, built from weighted attributes with value rules, set by admins or marketing users. Imported leads can take up to 4 hours to score — [Lead Engagement Scoring](https://help.leadsquared.com/lead-engagement-scoring/); [Lead Quality Criteria](https://help.leadsquared.com/lead-quality-criteria/)
- The "Lead Score Change" webhook event exists — [Webhooks](https://apidocs.leadsquared.com/webhooks/)

**Stages, ownership, sharing**
- Default lead stages are Prospect, Opportunity and Customer. Admins create Active and Inactive stages, can reorder them, and can enable comments on stage change — [Lead Stages](https://help.leadsquared.com/managing-and-configuring-lead-stages/)
- Change owner on one lead, on up to 200 selected per page, or by Bulk Update for all. Allowed for Admin, Marketing User, Sales Manager or Sales Group Manager — [Change Lead Ownership](https://help.leadsquared.com/how-to-manually-assign-or-change-the-ownership-of-leads/)
- Lead Share: time-bound read or edit access to any user across groups, auto-revoked. Default revoke after 90 days (max 1 year); 200 per request batch; 2,000 leads per user per request — [Lead Share](https://help.leadsquared.com/how-to-share-leads-for-a-limited-duration/); [Access Limits](https://help.leadsquared.com/access-limits-of-features/)

### Inferences
- For India B2B2C verticals, phone-as-unique-key, Phone Control normalisation, and webhook-URL connectors for lead portals are table stakes.
- Distribution Engine is LeadSquared's most differentiated routing IP: priority rules, availability calendars, SLA reassignment chains, queues and load balancing. A competitor should treat this as a first-class native module, not an automation card.

### Gaps
- The full automation "Distribute Lead" card options were only partly verified (tag-archive snippet).
- Lead enrichment and email/phone validation: native enrichment was not found. An email-validation connector (Bouncify) exists in the sitemap but was not read.
- Missed-call lead capture: not read. It is typically delivered via telephony connectors.
- "Lead nurturing" is done via automation and email campaigns. No separate nurture module was found.

---

## Q3. B. Contacts, accounts, custom objects, custom fields, tags, lists, smart views

### Takeaway
There are three main entities: Leads (default), Opportunities (paid) and Accounts (paid, B2B). A newer, NextGen-only **Object Types** module (custom object types such as Student/Parent/Dealer, 5 by default) cannot coexist with Accounts. Deep field extension uses **Custom Field Sets (CFS)**, which are grouped and repeatable fields that can include files and images. Segmentation uses static, dynamic or refreshable Lists and Smart Views tabs.

### Cited Findings
- Leads are available by default, while Accounts and Opportunities are paid features enabled by support. Account access follows lead ownership: a sales user can access an account if they own a lead associated with it. Sales groups can be lead-based or account-based. Account activities are separate activity types — [Leads, Opportunities and Accounts](https://help.leadsquared.com/leads-opportunities-and-accounts/)
- Accounts module manages B2B relationships (partners, vendors) with account types, stages and owners, and supports filtering by lead/account/activity fields. Export is capped at 100,000 accounts — [Manage Accounts](https://help.leadsquared.com/manage-accounts/)
- Object Types: each type has its own fields, forms, opportunity pipelines, activities, tasks, Smart Views, email campaigns and reports. Requires NextGen and support enablement. A default object type cannot be deleted. Objects arriving via third-party connectors fall into the default type. **Cannot be enabled alongside Accounts** — [Object Types Feature Guide](https://help.leadsquared.com/object-types-feature-guide/)
- Object associations are configured with a maximum number of associations, and the Associations tab shows up to 5 fields — [Object Types Associations](https://help.leadsquared.com/object-types-associations/)
- Custom Field Sets attach to leads, activities and opportunities through a new custom field of type "Custom Field Set". They appear in grids, advanced search and the lead details page, and can be imported and exported. File fields in a CFS are private to the lead and deleted with it. Bulk update does not cover file fields. CFS is not supported on mobile create forms, the agent popup or the vCard — [Adding Custom Field Sets to Leads](https://help.leadsquared.com/adding-custom-field-sets-to-leads/)
- There is no dedicated currency type: you create a CFS Number field shown as Currency, using the account's default currency format set in Company Profile — [How to Create a Currency Field](https://help.leadsquared.com/how-to-create-a-currency-field/)
- Lists come in three kinds: Static (manual), Dynamic (auto-add on criteria) and Refreshable. Lists are used for email/SMS campaigns, automations and bulk actions. Dynamic and refreshable lists cannot use wildcard operators — [List Management](https://help.leadsquared.com/list-management-feature-guide/)
- Smart Views is a tabbed workspace for Accounts, Leads, Opportunities, Activities and Tasks, with filter-based tabs, counts and auto-refresh. Non-admins create personal tabs; admins create tabs and assign them to teams. Default tabs are My New Leads, My Leads with Pending Tasks, My Engaged Leads and My Customers. Users can subscribe to daily Smart View summaries. Maximum 10 tabs — [Smart Views Feature Guide](https://help.leadsquared.com/smart-views-feature-guide/); [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- Tags: "Marketing tags" apply to landing pages, email campaigns, email templates and automations for filtering, and are managed by Admin or Marketing users — [Manage Marketing Tags](https://help.leadsquared.com/manage-marketing-tags/)
- Mavis DB is a custom database/table store (200MB on Pro, 1GB on Super) used by portals, forms and the LOS document checklist — [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/); [Document Manager Configuration](https://help.leadsquared.com/document-manager-configuration/)

### Inferences
- There is no separate "Contact" entity in the classic model: the lead record acts as the person or contact throughout its lifecycle. "Contacts" on the pricing page means lead/contact records (unlimited).
- The "Accounts vs Object Types" exclusivity suggests Object Types is a re-platforming of the data model on NextGen.

### Gaps
- No native free-form record tags on leads were found (only marketing tags). Leads may use custom dropdown or multi-select fields instead. Not confirmed.

---

## Q4. C. Opportunities and pipeline

### Takeaway
Opportunities are multiple deals per lead, each belonging to an **Opportunity Type** (a pipeline per product: Home Loan, MBA, etc.). Each type has fixed statuses Open/Won/Lost with configurable **stages under each status**, its own fields and forms, plus dedupe rules, distribution, quotas and approvals. The Manage Opportunities page is a list or grid view. No Kanban or forecasting documentation was found.

### Cited Findings
- Opportunities represent cross-sell and up-sell deals. Each opportunity type is a separate pipeline with its own fields, stages, activities, tasks and automations. Enabled via support — [Opportunity Management Feature Guide](https://help.leadsquared.com/opportunity-management-feature-guide/)
- Statuses are fixed (Open, Won, Lost) and cannot be edited or extended. Stages are sequential within each status. Comments on status change are optional but mandatory once enabled, including via API. Default status and stage can be set. Status, Owner and Opportunity Name are mandatory. There is an org setting "Restrict operations on closed opportunities (Won/Lost)" — [Opportunity Types Configuration](https://help.leadsquared.com/opportunity-types-configuration/)
- Manage Opportunities page: list per opportunity type, bulk update, import/export, advanced search, per-user column customisation, add lead inline — [Manage Opportunities Page](https://help.leadsquared.com/manage-opportunities-page/)
- Related features: opportunity card customisation, Custom Opportunity Actions and Custom Opportunity Tab connectors, CFS on opportunities, opportunity permissions, time-bound opportunity sharing, Opportunity Assignment Quota, and opportunity telephony integration — [Opportunity Management Feature Guide](https://help.leadsquared.com/opportunity-management-feature-guide/)
- Sales plans list "Deal Pipeline Reports", "Opportunity Collaboration" and "Quote Creation and Management" — [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/)
- Products: Manage Products allows 500 by default, 1,000 max. There are Product Create/Update/Delete webhooks and product APIs — [Access Limits](https://help.leadsquared.com/access-limits-of-features/); [Webhooks](https://apidocs.leadsquared.com/webhooks/); [API Docs index](https://apidocs.leadsquared.com/)
- Opportunities can be exported up to 1M or more on request (help titles "export-up-to-a-million-opportunities") — [help sitemap](https://help.leadsquared.com/post-sitemap.xml)

### Inferences
- Won/lost reasons are modelled as Stages under the Won and Lost statuses, plus mandatory status-change comments, rather than a separate reason picklist.

### Gaps
- No Kanban or board view for opportunities was found in help docs (searches returned only the list-style Manage Opportunities page) — [web search result](https://help.leadsquared.com/manage-opportunities-page/). Unverified either way.
- No sales forecasting module was found in docs. ACE Goals cover targets, not forecast categories.
- The quote creation feature is listed on pricing but its help article was not located.

---

## Q5. D. Activities, tasks, calendar, field sales and mobile

### Takeaway
Activities are events done by or to a lead, with core types (email open, page visit) and custom types (Site Visit, KYC Collection) carrying their own fields, score, direction and location tracking. Tasks are user work items of two kinds: Appointments (calendar, recurring allowed) and To-dos. Field sales is a major strength: check-in/out attendance, geo-tracking, geofenced activities and tasks, Journeys (beat plans or PJP with manager approval), Field Intelligence reports, device binding, and offline mode.

### Cited Findings
- Custom activity types are created in Settings > Leads > Custom Activities & Scores. Each has Name, Score, Direction (Inbound/Outbound), Enable Details View (activities and tasks on an activity), Delete permission, Track Location (mobile) and Log Activity Changes. Default fields are Notes, Status and Owner. Custom fields can be String, Number, DateTime, DropDown, etc., with Mask Value. There is a form-layout designer — [Add Custom Activity](https://help.leadsquared.com/add-custom-activity/)
- Activities vs tasks: activities are actions by a lead (or posted by users or systems), while tasks are Appointments or To-dos assigned to users with a scheduled date. Task types are configurable, with limits of 20 task types and 30 to-do types — [Tasks Feature Guide](https://help.leadsquared.com/tasks-feature-guide/); [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- Recurring tasks: only Appointment types can recur, set with a range of recurrence. Automation "Create Task" can also make appointments recurring — [Create Tasks and Schedule Reminders](https://help.leadsquared.com/how-to-create-tasks-and-schedule-reminders-2/); [Sales Execution actions](https://help.leadsquared.com/automation-actions-sales-execution/)
- Calendar sync (paid Connector): Google or Outlook, Two-way, Inbound or Outbound. Only Appointment task types sync, and they sync to the task owner's calendar — [Google/Outlook Calendar Sync Connector](https://help.leadsquared.com/google-outlook-calendar-sync-connector/)
- Check-in/Check-out: configured by role or group with exclusions. The pop-up appears at web or mobile login. Statuses are Online, Away and Offline (Offline checks the user out). Used for availability-based distribution — [Check-In/Check-Out](https://help.leadsquared.com/user-management-features-check-in-and-check-out/)
- Location tracking (Android and iOS) requires check-in. Reports include Field Sales Activity Tracker, Real-time Location of Users, User Location History, and My Location History (mobile). "Leads Near Me" — [Location Tracking on Mobile](https://help.leadsquared.com/location-tracking-leadsquared-mobile/)
- Geofencing: a JSON config lists activity event codes and a radius in metres, so activities can only be posted near the lead's address. Also works for Appointment and To-do tasks and multiple lead locations via a Geolocation CFS. Needs Android v14.3+ or iOS v12.4+ — [Geofencing](https://help.leadsquared.com/leadsquareds-geofencing/)
- Journeys (mobile field sales; add-on on the pricing page): users create plans (beat plan or PJP) with a date range and leads or lead templates, optionally with manager approval. Publishing creates To-dos, tracked via My Trips, Tasks and Smart Views — [Journeys Feature Guide](https://help.leadsquared.com/journeys-feature-guide/); [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/)
- Field Intelligence (enabled by support) includes: Distance Travelled report (GPS, web), Field Force Insights (web and mobile), My Teams (mobile, contact a rep by call, SMS or WhatsApp), and Device Binding (one device per user) — [Field Intelligence](https://help.leadsquared.com/field-intelligence-feature-guide/)
- Offline: the mobile app supports offline check-in/out, leads, opportunities and account views, activities, tasks, Smart Views and dashboard — [Features Supported on Android and iOS](https://help.leadsquared.com/features-supported-on-the-leadsquared-android-and-ios-apps/). Offline task completion is limited to lead tasks due today, opened from the Task List, with single-level forms. These are marked "Completed (Offline)" until synced, and task types are configured via JSON — [Complete Tasks Offline](https://help.leadsquared.com/complete-tasks-offline-on-the-leadsquared-mobile-app/)
- Mobile Lead 360 (with CASA enabled) lets you build the mobile lead page from a Quick View card plus tabs or widgets, with team-specific views — [Lead 360](https://help.leadsquared.com/lead-360-feature-guide/)
- Mobile login options: Google, Azure AD, Okta, and 2FA via SMS, Email or Google Authenticator — [Features Supported on Android and iOS](https://help.leadsquared.com/features-supported-on-the-leadsquared-android-and-ios-apps/)

### Inferences
- The field model of geofence, beat plan, device binding and offline sync is aimed at BFSI and pharma field forces in India. A competitor targeting these verticals needs at least check-in/out, geotagged activities, and offline task completion.

### Gaps
- Task SLA or escalation on overdue tasks, outside Service CRM and the Distribution Engine SLA: only "Task Reminder" triggers and Notify-User actions were found. No native task escalation chain was found.
- "SIERA" is reporting, not AI (see Q10).

---

## Q6. E. Communication: email, WhatsApp, SMS, telephony, chat, Converse

### Takeaway
Every outbound channel except email depends on a provider. WhatsApp runs through a native "WhatsApp Business" Marketplace connector with **18 supported providers or BSPs**, including Meta Cloud API, Gupshup, Kaleyra, Infobip, WATI, Interakt, Airtel and Tata Tele. SMS runs through about 31 Indian SMS connectors and requires DLT-approved templates. Telephony runs through provider connectors plus a "Universal Telephony Connector" (UTC) API framework. Converse is the two-way chat inbox for WhatsApp, US SMS and the in-app "Carter" channel.

### Cited Findings
**Email (Native)**
- Campaigns use a drag-drop, HTML or plain-text editor, mail merge, dynamic content and AI copy, with scheduling and targeting of lists. Tracking covers opens, clicks, bounces, unsubscribes and spam, and bot-filtered opens and clicks are removed automatically. Reports can be exported as segments into new lists — [Email Campaign](https://help.leadsquared.com/email-campaign/)
- Email settings: subscription categories (max 20), blocked addresses and domains, sender restrictions, From-address restrictions, and DKIM/SPF. Sending consumes email credits — [Email Settings Feature Guide](https://help.leadsquared.com/email-settings-feature-guide/); [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- Gmail/Outlook email integration is listed on the Sales plans. An Email Sync v2.0 connector exists — [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/); [help sitemap](https://help.leadsquared.com/post-sitemap.xml)

**WhatsApp (Connector + 3P BSP)**
- Supported providers: WhatsApp Client (self-hosted or LeadSquared-hosted On-Prem API client), WhatsApp Cloud, Gupshup, Infobip, Kaleyra, ValueFirst, Zoko, RouteMobile, Airtel, WATI, WhatCX, Ivosights, Apex, DoubleTick, Interakt, AiSensy, Tata Tele Business Services, Chatbot.team — [WhatsApp Business Messaging Connector](https://help.leadsquared.com/whatsapp-business-messaging-connector/)
- Setup: install "WhatsApp Business" from the Apps Marketplace, then add a number with an account name. Options include auto-creating leads from unknown numbers with a lead source. Choose the provider and enter credentials (e.g. Cloud API uses a permanent system-user token with whatsapp_business_messaging and whatsapp_business_management permissions). Webhooks are auto-registered, or copied manually. Then map an activity field so each WhatsApp message is posted as an activity — [WhatsApp Connector](https://help.leadsquared.com/whatsapp-business-messaging-connector/); [Cloud API integration](https://help.leadsquared.com/leadsquared-whatsapp-integration-with-whatsapp-cloud-api/)
- Templates are approved at the provider and Meta (24–48h), then added under Apps > WhatsApp Templates. Variables {{n}} map to mail-merge fields. Templates support media (static or dynamic URL from a lead or activity field), document file names, dynamic button templates and a compliance type (opt-in or opt-out), plus an "Available in Converse" toggle. Interactive-button templates are noted as unsupported in one context — [WhatsApp Connector](https://help.leadsquared.com/whatsapp-business-messaging-connector/)
- 24-hour customer care window, opt-in requirements, and an opt-out lead field that blocks outbound sends. Message limits follow Meta tiers (initially 1,000 unique recipients/day) and can only be changed by LeadSquared via support access; custom limits are not allowed — [WhatsApp Connector](https://help.leadsquared.com/whatsapp-business-messaging-connector/)
- Sending: one-to-one, "WhatsApp Bulk" from list or grid actions, and automation actions (send WhatsApp, with dynamic media). Delivery and read tracking; inbound attachments are received. WhatsApp reports and WhatsApp link tracking articles exist — [WhatsApp Connector](https://help.leadsquared.com/whatsapp-business-messaging-connector/); [help sitemap](https://help.leadsquared.com/post-sitemap.xml)
- Groups are not supported. The WATI integration lacks delivery status — [WhatsApp Business FAQs](https://help.leadsquared.com/whatsapp-business-faqs/); [WATI integration](https://help.leadsquared.com/leadsquared-whatsapp-integration-with-wati/) (search snippet)

**SMS (Connector + 3P)**
- About 31 Indian SMS providers, including Karix, Gupshup, ValueFirst, Textlocal, Route Mobile, Twilio, Infobip, Exotel, MSG91, Airtel, Pinnacle, Sinch and Ozonetel. Bulk SMS support is marked per provider. Prerequisites: enabled by support, plan must support SMS, and DLT-approved sender ID and templates (Principal Entity ID) — [SMS Connectors India](https://help.leadsquared.com/leadsquared-sms-connectors-india/)

**Telephony (Connector + 3P)**
- Integrates cloud telephony and contact centres "like Exotel, Ozonetel, Ameyo, CTM". Features: Click2Call (from grids, lead details, Smart Views, opportunity pages), Call Route of inbound calls to the lead owner, Agent Popup, Call Disposition, call logs with recordings, and opportunity-level call logging — [Telephony Feature Overview](https://help.leadsquared.com/leadsquared-telephony-feature-overview/)
- Universal Telephony Connector (UTC) uses a feasibility checklist: Outbound Calls, Agent Popup, Agent Panel, Call Log, Call Disposition, Call Routing. LeadSquared only pushes leads to the provider; dialing (predictive or progressive) is done by the provider. The provider calls the LeadSquared Agent Popup and Call Log APIs and must whitelist LeadSquared IPs — [UTC Telephony Feasibility](https://help.leadsquared.com/utc-telephony-feasibility/); [Call Log API](https://apidocs.leadsquared.com/call-log-api-for-leadsquared-generic-telephony-connector/)
- Named connector articles include Knowlarity SuperReceptionist, 3CX, Ameyo preview dialing, CallGear, RingCentral and CallTrackingMetrics — [help sitemap](https://help.leadsquared.com/post-sitemap.xml)
- Maximum virtual numbers per telephony connector: 10 by default — [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- Mobile Cloud Calling (paid) places VoIP or cloud calls from the mobile app through the provider's Click2Call, Agent-popup and DID APIs. Setups are documented for Knowlarity, MCube, Ozonetel (CCaaS and Cloud Agent) and Tata Tele — [Mobile Cloud Calling](https://help.leadsquared.com/mobile-cloud-calling/)
- SIM-based call tracking and recording via the mobile app plus the "Call and SMS tracker" app: recording on Android only (device-dependent, stored as mp4); iOS tracks only outbound calls placed from the app. Calls are posted as activities. Admin settings: Track Calls, Record Calls (None or All), Track SMS, and override device settings — [How Calls Are Recorded](https://help.leadsquared.com/how-inboundoutbound-calls-are-recorded-in-the-leadsquared-application/)

**Chat / Converse / Chatbot**
- Converse is an omnichannel real-time chat. Channels: SMS (US only, via CTM or RingCentral texting), WhatsApp, and Carter (in-app notifications). Supports media, lead-context view, notifications, agent availability, and routing rules. Enabled by support. Also available on mobile — [LeadSquared Converse](https://help.leadsquared.com/leadsquared-converse/)
- Chatbot (paid Connector) is a no-code, menu-driven builder. Bot kinds: Journey-based, AI Help Bot (Q&A utterances) and AI Knowledge Bot (trained on uploaded docs or URLs). Channels are WhatsApp (natively Kaleyra or Gupshup; others on request) and website or portal. It can capture leads, collect documents and book appointments via the Task APIs — [LeadSquared Chatbot](https://help.leadsquared.com/leadsquared-chatbot/); [AI Knowledge Bot](https://help.leadsquared.com/ai-chatbot/)
- Third-party chat connectors: LiveChat, Olark, Tawk.to, Zendesk Chat — [help sitemap](https://help.leadsquared.com/post-sitemap.xml)

### Inferences
- The "BSP-agnostic connector + activity mapping + Converse inbox" pattern is how LeadSquared avoids being a BSP itself (aside from optionally hosting the WhatsApp API client). A competitor can copy this with a provider-adapter interface.
- Unified history is achieved by posting every message or call as an activity on the lead timeline.

### Gaps
- Social channels (Facebook/Instagram DMs) for sales CRM were not verified. Service CRM has a "social-media" channel article (not read).
- Auto-dialer: per the UTC doc, dialing modes belong to the telephony provider, not LeadSquared.

---

## Q7. F. Automation, workflows, webhooks, Lapps, approvals, error handling

### Takeaway
LeadSquared Automation is a visual canvas of Trigger, then Conditions (If/Else, Multi If/Else, Wait, Wait Until Activity, Compare, Split Test, If Exists), then Actions. Actions cover messaging, lead/opportunity updates, sales execution (tasks, notify, distribute), custom (webhook, Lapp, connector cards) and sub-automations. Hard limits: 50 cards per automation, 50 runs per lead per day (loop guard), and a total wait of 400 days per path. Webhook and Lapp cards have a 30-second timeout with 0–3 retries spaced 5 minutes apart. A Failure Report allows retry.

### Cited Findings
- Automation types: Account, Lead, Opportunity, Activity, Tasks, User (check-in/out, workday, holiday, leave), and At Regular Intervals. Group-level automation lets sales group managers build automations for their group (on demand) — [Automation Home](https://help.leadsquared.com/automation-home/); [Group Level Automation](https://help.leadsquared.com/group-level-automation/)
- Lead-side triggers: New Lead (optionally on import), Lead Update (field changes), Lead Added to List (and a manual trigger from a static list), On a Specific Date. Opportunity triggers: New, Update, Specific Date, Added to List. Activity triggers: New or Update on lead or opportunity, Activity on Activity. Task triggers: Created, Updated, Reminder, Completed (lead or opportunity). An Owner change via the distribute card does not fire the Lead Update trigger (loop guard). Bulk triggers have limits — [Triggers in Lead Automation](https://help.leadsquared.com/triggers-lead-automation/)
- Bulk-trigger limits: lead create, lead update, activity add and activity update 10,000 each; lead added to list 25,000; account create/update 10,000. Also 50 cards per automation; automation count "varies based on the current plan"; workflow history retained 10 days — [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- An automation auto-terminates after 50 triggers for one lead in a day — [Automation Home](https://help.leadsquared.com/automation-home/)
- Multi If/Else: one If, any number of Else-If, and an Else, evaluated left to right with first match winning. Not available in account automations — [Automation Conditions – If/Else](https://help.leadsquared.com/automation-conditions-ifelse/)
- Wait cards (Wait, Wait Advanced, Wait Until Activity, Wait Until Workday): combined wait per path is 400 days at most. Mail-merged wait values need a default max — [Automation Wait Time Limit](https://help.leadsquared.com/leadsquared-automation-wait-time-limit/)
- Messaging actions: Send Email (template), Send Opt-in Email, Send SMS (needs connector), WhatsApp. Cards can be renamed in draft. Per-automation email report — [Automation Actions – Messaging](https://help.leadsquared.com/automation-actions-messaging/)
- Sales execution actions: Notify User, Create Task (recurring allowed), Distribute Lead/Opportunity/Activity/Task — [Automation Actions – Sales Execution](https://help.leadsquared.com/automation-actions-sales-execution/)
- Custom actions: Webhook (URL, content type, custom headers, selected-field payload, save response for later cards, notify-on-failure users, retry count 0–3 with 5-minute waits, 30-second timeout) and Call Lapp. Installed connectors add their own cards (e.g. UDS, Nudge) — [Automation Actions – Custom](https://help.leadsquared.com/automation-actions-custom/)
- Error handling: the Automation Failure Report lists failed cards with reasons and supports retry of one card or all. There is an entity-level run view (green, dotted or red arrows). Email alert goes to up to 20 users on the first failure per automation per day — [Automation Failure Report](https://help.leadsquared.com/automation-failure-report/). An Automation Audit Report gives version history — [Automation Home](https://help.leadsquared.com/automation-home/)
- Account webhooks (Settings > API and Webhooks): many events (lead create, update, delete, merge, ownership change, score change, stage change, field change; activity create/update; opportunity events; task events; product events; user events; leave events; landing page submission). Content type JSON, form-urlencoded or text. Execution delay, custom headers, notify-on-failure. 3 attempts before marking failure; 10-day history. Activities are batched per minute in a single post — [Webhooks (API docs)](https://apidocs.leadsquared.com/webhooks/); [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- Lapps: serverless JavaScript functions hosted in LeadSquared (function main(queryString, body, callback)), with settings, a key-value DB (dbget/dbput), logging and SDK shortcuts (lscreatelead, lssendemail, etc.). Invoked via REST URL, automation, rules or webhooks. Supports zip upload, MySQL/MSSQL proxies with fixed IP, AI code validation, audit history and usage dashboards. "15+ pre-built Lapps." Access by request — [Lapps](https://apidocs.leadsquared.com/lapps/); [Writing Code in Lapps](https://apidocs.leadsquared.com/writing-code-in-lapps/); [Pricing FAQ](https://www.leadsquared.com/pricing/)
- Batch Jobs (scheduled custom code) appear on plans and in the API docs — [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/); [API Docs index](https://apidocs.leadsquared.com/)
- Forms & Processes: Dynamic Forms are single or multi-step and capture leads, opportunities, activities and tasks in one form. They support sections, tabs, sub-forms, show/hide rules, data push and pull, KYC docs, e-signature and payment fields. The Process Designer decides where and when a form appears (the "workplace") — [Forms and Processes Feature Guide](https://help.leadsquared.com/forms-and-processes-feature-guide/)
- Approvals (paid Connector "Approvals Flow"): triggered on leads or opportunities by criteria. Approver matrix of up to 6 levels using Level 1–6 managers from the reporting hierarchy, teams or sales groups (with assignment method), or user fields, plus a mandatory default approver. Actions: Approve, Reject, Forward, Return (send back for correction, then Resend), Discard, plus custom statuses. In-app and email notifications; mobile support. "Deviation" tagging for lending LOS. Requires Lead Sharing, Opportunity Sharing, and the Custom Opportunity Tab for opportunity approvals — [Approvals Connector](https://help.leadsquared.com/approvals-connector/)
- Escalations and SLAs: the Distribution Engine SLA reassigns on missed first response (Q2). Service CRM SLA policies cover reminders and escalations (Q9).

### Inferences
- LeadSquared splits "workflow" into four engines: Automation (event-driven canvas), Rules or webhooks (simple event pushes), Forms & Processes (UI-driven guided processes), and UDS (integration flows). Lapps is the code escape hatch for all of them. A competitor can unify these but must offer retry, a failure-report UI and loop guards.

### Gaps
- The exact count of plan-based automation limits ("Basic" vs "Basic + Advanced" automation types) is not itemised publicly.
- Lapps execution limits (timeout, memory, invocations) and pricing were not found.

---

## Q8. G. Marketing: campaigns, landing pages, forms, attribution

### Takeaway
Native marketing covers email campaigns, legacy landing pages and the paid **Landing Pages Pro**, form widgets, website visitor tracking, lists, automations and UTM capture. WhatsApp and SMS bulk sends go through the connectors. A GenAI email writer exists on request. ROI and attribution beyond lead-source fields was not documented in detail.

### Cited Findings
- Email Campaigns target one or more lists and are scheduled or sent immediately. Reports cover delivery, open, click, no-response, spam and unsubscribe, by list and by top links — [Email Campaign](https://help.leadsquared.com/email-campaign/)
- GenAI for emails: a 4-step wizard (prompt with tone; content; pick from 5 subject lines; preview) in the Email Library, campaigns, one-to-one and list emails. Enabled on request. **Not available on NextGen** or in the HTML editor — [GenAI Email Content](https://help.leadsquared.com/using-leadsquareds-genai-to-create-email-content-subject-lines/)
- Landing Pages Pro (paid): drag-drop designer, industry templates, dynamic content via URL, dynamic forms with OTP and Captcha, custom domains, analytics — [Landing Pages Pro](https://help.leadsquared.com/landing-pages-pro/)
- Landing-page security: Google reCAPTCHA, and accepting submissions from registered domains only — [Summary of Security Features](https://help.leadsquared.com/summary-of-leadsquared-security-features/)
- UTM-to-field mapping: see Q2 — [Capturing UTM Parameters](https://help.leadsquared.com/capturing-utm-parameters/)
- Visitor-tracking history on lead details is retained for 100 days. The tracking cookie lasts 2 years and is customisable — [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- Marketing pricing rows: list segmentation, social media connectors, website event tracking, marketing retargeting connectors (Facebook and Google retargeting connectors exist), dynamic landing pages and form widgets — [Marketing Automation Pricing](https://www.leadsquared.com/marketing-automation-pricing/); [help sitemap](https://help.leadsquared.com/post-sitemap.xml)

### Inferences
- LeadSquared positions marketing as a per-account bundle priced separately from per-seat sales. Its "marketing" is mostly lead-gen plus nurture, not a full multi-touch attribution suite.

### Gaps
- Campaign ROI and cost tracking, and multi-touch attribution models, were not found in docs read.
- No dedicated WhatsApp campaign module was found beyond "WhatsApp Bulk" plus automation.

---

## Q9. H. Service CRM (ticketing)

### Takeaway
Service CRM (also called "Service Cloud") is a separately licensed ticketing product on the same lead data. It offers omnichannel ticket creation (call, email, chatbot, API, social), assignment rules, priority-based SLA policies (first, next and resolution response) with reminders and escalations on business hours, CSAT, and a "Lexi AI" layer (AI Agents, Ticket AI Summary, Auto QA, AI field enrichment). Each Lexi AI feature is paid.

### Cited Findings
- Service CRM is paid. Channels: call, email, chatbot, API. Features include assignment rules, SLA policies, customer verification, notifications, holiday calendar, quick replies, business hours and CSAT surveys. Admin login is at login.leadsquared.com; agents use a separate Marvin/NextGen login URL. A telephony integration is recommended — [Service CRM Feature Overview](https://help.leadsquared.com/service-crm/service-crm-feature-overview/)
- SLA policy: a default policy plus custom policies. Per-priority First Response, Next Response and Resolution times (days, hours, minutes) calculated on selected business hours. Re-apply on update of up to 3 ticket fields. Reminder emails before breach and escalation emails after — [SLA Configuration](https://help.leadsquared.com/service-crm/service-level-agreement-sla-configuration/)
- Assignment rules trigger on ticket or lead fields and assign to a user, a Service Group (with routing order) or a user property (e.g. Last Ticket Owner), based on availability, shift and capacity. Rules run in priority order and skip tickets that already have an owner or are Closed — [Assignment Rules](https://help.leadsquared.com/service-crm/assignment-rules/)
- AI Agents (paid): auto-answer and close tickets of a chosen ticket type when confidence meets a threshold. Trained on "Auto Response" resources. Workday templates and exclusion rules apply. An AI Handled Tickets tab and dashboard with CSAT — [AI Agents](https://help.leadsquared.com/service-crm/ai-agents/)
- Ticket AI Summary (paid): a structured card with 4 custom AI sections (editable prompts that can reference ticket fields) and 4 system sections (SLA, properties, parent/child, feedback) — [Ticket AI Summary](https://help.leadsquared.com/service-crm/ticket-ai-summary/)
- Auto QA (paid, Lexi AI) scores agent email interactions on Grammar, Empathy, Ticket Closure plus custom prompt-based parameters, with weights totalling 100. Calls are not yet supported — [Auto Quality Assurance](https://help.leadsquared.com/service-crm/auto-quality-assurance/)
- Other Service CRM articles: customer-sentiment-based escalation workflows, ticket duplicate detection, ticket tags, social media, portal form configuration, process builder, AI field enrichment, sending SMS or WhatsApp on tickets — [help sitemap](https://help.leadsquared.com/post-sitemap.xml) (titles only; not read)

### Inferences
- The service desk reuses Sales CRM primitives (leads as customers, telephony, WhatsApp connectors). A multi-tenant competitor can share the person model across sales and service.

### Gaps
- Service CRM pricing and plan tiers are not public.
- The customer self-service portal for tickets (vs Portals for applications) was not verified in detail.

---

## Q10. I. Reports, analytics, dashboards

### Takeaway
There are two layers. Standard (V1) reports, with saved and scheduled delivery, run in Reports Home. **SIERA** ("Sales Intelligence and Efficiency through Reports and Analytics") is the paid self-service report and dashboard builder with data sources, joins and unions, an expression builder, pivots, drill-down and scheduling. "SIERA" is a reporting tool, not an AI product. AI analytics now sits in Lumen Copilot (Reporting & Insights).

### Cited Findings
- SIERA covers custom reports, filters, hierarchy-trickle reports, pivots, custom expressions, drill-down to records (permission-aware), quick export to CSV, Excel or PDF (restrictable by permission templates), and scheduling. Enabled via the account manager or siera.support — [SIERA Feature Guide](https://help.leadsquared.com/siera-feature-guide/)
- Report builder limits: up to 20 fields as columns, 3 row groupings, 52 visible pivot columns. Data sources can be joined or unioned, and custom columns built via expressions — [SIERA Report Builder](https://help.leadsquared.com/siera-report-builder/)
- Standard reports: pinned reports, tags, saved reports and scheduled delivery. Report Profiles control which reports and dashboards each team sees — [LeadSquared Reports](https://help.leadsquared.com/leadsquared-reports/)
- Call Analysis Report in SIERA covers inbound, outbound, connected, unanswered and missed calls plus talk time, by group or agent, with up to 15 filters — [Call Analysis Report](https://help.leadsquared.com/using-the-call-analysis-report-in-siera/)
- Dashboards: max 25 dashlets per dashboard — [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- Sept 2026 analytics release: period comparison and trend indicators, chart colour selection, and table calculations ("Show Value As") — [Analytics Updates Sept 2026](https://help.leadsquared.com/news/analytics-updates-september-2026/)
- ACE (paid) sales performance management: Goals that trickle down the hierarchy, Incentives (formula builder), Leaderboards and gamification, Nudges. Requires a published Ruleset and an org hierarchy — [ACE Feature Guide](https://help.leadsquared.com/ace-feature-guide/)
- Other report types: Automation report, failure report and usage report; Distribution Engine reports and logs; duplicate leads; deleted-leads history; lead source report; landing page reports; WhatsApp reports — [Automation Failure Report](https://help.leadsquared.com/automation-failure-report/); [Distribution Engine](https://help.leadsquared.com/distribution-engine/); [help sitemap](https://help.leadsquared.com/post-sitemap.xml)

### Inferences
- The plan-level "BYOR" (build-your-own-report) quotas (2 or 5 per user on sales, 25 or 50 on marketing) suggest a competitor could gain by not rationing custom reports.

### Gaps
- A list of standard out-of-the-box report names (funnel, user productivity) was not compiled; only categories were seen in the help navigation (Lead Analytics, User Productivity, Administrative Reports, User Activity Analytics).

---

## Q11. J. Users, roles, permissions, security, audit, compliance

### Takeaway
There are fixed base roles (Sales User, Sales Manager, Marketing User, Administrator, plus Super Administrator), refined by **Permission Templates** (CRUD, import, export and field-level access per entity, applied to a user, role or sales group). **Sales Groups** control record visibility through hierarchy. **Teams** control workday, holiday, leave, views and dashboards. Security features include IP whitelisting, 2FA, SSO (Google, ADFS, Azure AD, Okta), session controls, field-level encryption with BYOK, audit logs and a lead field audit trail. ISO 27001:2022 and SOC 2 Type 2 are claimed. Data is hosted on AWS in 7 regions, including two in India.

### Cited Findings
- Roles: Sales User (own leads only; no marketing functions); Sales Manager (all leads; limited settings); Marketing User (all leads plus marketing functions); Administrator (everything); Super Administrator (can apply permission templates to admins) — [User Roles and Access Rights](https://help.leadsquared.com/user-roles-and-access-rights/)
- Permission templates restrict view, create, edit, delete, export and import on leads, opportunities and accounts; user admin; activities; tasks; dashboards, reports, custom apps and APIs. Partial (field-level) view and edit on lead, activity and task fields. Available "on select plans" (Pro has 7 templates, Super unlimited) — [Permission Templates](https://help.leadsquared.com/permission-templates/); [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/)
- Sales Groups vs Teams: groups manage lead, account and opportunity access for sales users (group managers can view or modify all group leads, and optionally create automations). Teams apply to all users, for workday templates, holiday calendar, leave tracker, lead-details views, Smart Views and dashboards — [Sales Groups vs Teams](https://help.leadsquared.com/what-is-the-difference-between-sales-groups-and-teams/)
- Security features: IP whitelisting (account level only; tor and anonymous proxies blocked; covers web login and API), password encryption, mobile dynamic token, 2FA (mandatory or per user), authentication providers (Google, ADFS, API), trusted device, session login-expiry and idle timeout, force logout all, password policy — [Summary of Security Features](https://help.leadsquared.com/summary-of-leadsquared-security-features/); [IP Whitelisting](https://help.leadsquared.com/restriction-using-ip-whitelisting/)
- Audit logs (Settings > Security > Audit Logs): Apps and Connectors, Lead Field schema changes (kept 3 months), Permission Template assignment, Product, Deleted Automations, Sales Group, User Deactivation. Request History covers bulk import, export and delete, and support-access requests — [Security Settings – Audit Logs](https://help.leadsquared.com/leadsquared-security-settings-audit-logs/); [Summary of Security Features](https://help.leadsquared.com/summary-of-leadsquared-security-features/)
- Lead Field Audit (record-level trail of field changes by user or system, in UTC, about 15 minutes delay) is paid and "only on the Enterprise and Super plans" — [Lead Field Audit](https://help.leadsquared.com/lead-field-audit/)
- Field- and file-level encryption (on request) for lead, opportunity and activity fields and lead CFS, with BYOK via AWS KMS — [Field-Level Encryption](https://help.leadsquared.com/how-to-secure-sensitive-data-with-field-level-encryption/)
- API logs are kept 30 days — [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- Compliance: "ISO 27001:2022 certified and HIPAA compliant" — [Summary of Security Features](https://help.leadsquared.com/summary-of-leadsquared-security-features/). ISO 27001:2022 certified by BSI. AES-256 at rest with AWS KMS. TLS in transit. GDPR features (cookie consent, email opt-in) — [LeadSquared Security](https://www.leadsquared.com/security/). ISO 27001 and SOC 2 Type 2 appear on the Sales plans — [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/)
- Data residency: API hosts in Singapore, US, India (Mumbai, in21), India (Hyderabad, in22), Middle East (me61), Ireland (ir31) and Canada (ca12). The tenant region is fixed at account creation — [API Host](https://apidocs.leadsquared.com/api-host/)
- Sandbox v2: a config-only copy of live (no data), with conflict detection, Safe Mode (external calls suppressed), change tracking, and deploy to live — [Sandbox v2](https://help.leadsquared.com/leadsquared-sandbox-v2/)
- Data Purge policies: scheduled bulk deletion of activities and tasks older than a set window, run off-hours — [Data Purge Policy](https://help.leadsquared.com/data-purge-policy-feature-guide/)

### Inferences
- Visibility is ownership-based by default (Sales User sees only owned leads), widened by groups, managers, sharing and roles. This is simpler than criteria-based sharing rules.

### Gaps
- Login history and user audit trail of logins: not specifically confirmed (a "User Activity Analytics" report category exists in navigation).
- India's DPDP Act compliance statement was not found.

---

## Q12. K. Extensibility: API, webhooks, marketplace, custom UI

### Takeaway
REST v2 API authenticated with a per-user **accessKey and secretKey** (headers x-LSQ-AccessKey and x-LSQ-SecretKey; actions run as that user), with region-specific hosts, plan-based rate limits, bulk endpoints (25–50 records), and an **Async API** layer with queued retries. Extensibility also includes Lapps, Batch Jobs, UDS, an Apps Marketplace of connectors, custom tabs, actions and menus, a Data Reader endpoint, and Mavis DB.

### Cited Findings
- Auth: keys go in the query string or (recommended) headers; Service CRM APIs require headers. HTTPS only. Keys die when their user is deactivated. 401 on bad keys — [Authentication](https://apidocs.leadsquared.com/authentication/)
- Rate limits: see Q1. Bulk sizes: Create, Create/Update or Update leads in bulk take 50 per call; activities in bulk take 25 per call. Limits can be raised via Manage Subscription — [Rate Limits](https://apidocs.leadsquared.com/rate-limits/)
- Async API: wraps v2 with queueing. Returns a RequestId and a status API. Up to 10 retries for non-application errors (30s, 2m, 7m, 15m, 30m, 45m, 60m, 1.5h, 2h, 3h). Not meant for high throughput, and processing is capped — [Async API](https://apidocs.leadsquared.com/async-api/)
- API catalogue includes lead capture and create; lead and activity APIs; opportunities (including async); accounts; object type associations; products; users, check-in/out, sales groups, teams and permission templates; custom lead field creation; webhook CRUD; custom actions, tabs and menus; connectors; telephony (call log, agent popup, SSO key); portal auto-login keys; batch jobs; analytics — [API Docs index](https://apidocs.leadsquared.com/)
- Marketplace: connectors install from Apps > Apps Marketplace, with access granted by role or user. Categories in help: Lead Capture, Chat, Email, Generic, Google, Analytics, Online Ads, SMS, Messaging, Telephony — [Shiksha connector](https://help.leadsquared.com/integrate-shiksha-com-with-leadsquared/); [Distribution Engine page nav](https://help.leadsquared.com/distribution-engine/)
- Custom UI extension: Custom Tab connector (up to 10 lead tabs), Custom Opportunity Tab and Actions connectors, Custom Task Actions, custom user and list actions — [Access Limits](https://help.leadsquared.com/access-limits-of-features/); [help sitemap](https://help.leadsquared.com/post-sitemap.xml)
- Zapier integration exists — [help sitemap](https://help.leadsquared.com/post-sitemap.xml) ("leadsquared-zapier-integration")

### Inferences
- Keys are per user rather than OAuth apps. That is a weaker model a competitor can beat with scoped tokens and OAuth.

### Gaps
- No public OAuth2 for third-party apps was found. No GraphQL.

---

## Q13. L. AI features (verified list)

### Takeaway
AI exists in several separately enabled, mostly paid features. **Lumen Copilot** (an in-app agent with 77 CRM actions, knowledge Q&A and NL analytics, credit-metered). **Notespark** (call transcription, summary, action items, sentiment and custom insights in 20+ languages including Hindi, Kannada and Telugu; needs a telephony provider that records). **Invorto Voice Bot** (AI outbound and inbound voice agents, plus Invorto Insight for recorded-call analysis). **Chatbot** AI Help and Knowledge bots. **GenAI email** writer (not on NextGen). **AI Email Parser** add-on. Service CRM **Lexi AI** (AI Agents, Ticket AI Summary, Auto QA, AI field enrichment). An AI approval-email reader. "SIERA" is not AI.

### Cited Findings
- Lumen Copilot: a context-aware chat panel. It classifies prompts into Knowledge Query (help site), CRM Actions (77 actions across lead, task, activity, opportunity and user modules) or Reporting & Insights (charts or tables with a summary). It respects user permissions, uses the user's session, and requires confirmation for destructive operations. Credits: 1, 4 and 10 respectively — [Lumen Copilot](https://help.leadsquared.com/leadsquared-lumen/)
- Lumen access is managed per capability (Everyone, or specific roles, groups, teams or users) outside permission templates. Admin-only by default. Changes take up to 30 minutes — [Manage Lumen Copilot](https://help.leadsquared.com/manage-lumen-copilot-capabilities-and-access/)
- Notespark: post-call AI analysis of recordings posted via the Call Log API ("LeadSquared does not record calls"). Workspaces, insight blocks (prompts), business-context PDFs, vocabulary, minimum call duration, cards and custom fields via LiquidJS. Can create tasks and trigger automations. 20+ languages with side-by-side English translation. Enabled via account manager — [Notespark Feature Overview](https://help.leadsquared.com/notespark-feature-overview/)
- Invorto Voice Bot: an AI voice agent platform with system prompt, knowledge base, voice and language choice. Campaigns dial contact lists. Post-call transcript, summary, outcome, sentiment, score and custom fields. "Invorto Insight" analyses uploaded recordings. Telephony, AI models and voice providers are bundled in the subscription — [Invorto Voice Bot](https://help.leadsquared.com/invorto-voice-bot-feature-guide/)
- Chatbot AI Help Bot and AI Knowledge Bot (trained on uploaded files or URLs, with thumbs-up/down feedback). Paid — [AI Knowledge Bot](https://help.leadsquared.com/ai-chatbot/); [LeadSquared Chatbot](https://help.leadsquared.com/leadsquared-chatbot/)
- GenAI email content and subject lines, on request, not on NextGen — [GenAI Email](https://help.leadsquared.com/using-leadsquareds-genai-to-create-email-content-subject-lines/)
- Email Parser (AI-powered) is an optional add-on on the Sales and Marketing plans — [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/)
- Approval System connector uses AI to extract leave dates and fallback approver from emails (paid) — [Approval System Connector](https://help.leadsquared.com/approval-system-connector/)
- Lexi AI (Service CRM): AI Agents, Ticket AI Summary, Auto QA, all paid — see Q9
- Mobile "Speech to Text Conversion" and "Image to Text Capture" are listed on the Sales plans. OCR, bar code and QR in forms have a help article — [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/); [help sitemap](https://help.leadsquared.com/post-sitemap.xml)
- Other AI-titled help articles: "AI Loan Proposal", "Lapps AI-powered code validation" — [help sitemap](https://help.leadsquared.com/post-sitemap.xml); [Lapps](https://apidocs.leadsquared.com/lapps/)

### Inferences
- Predictive or ML lead scoring is not documented. Lead scoring is rule-based (activity points and weighted attribute rules). Third-party reviews that mention "predictive AI" on Super were not corroborated by official docs.

### Gaps
- The price per Lumen credit or credit bundle is not public. Notespark and Invorto pricing are not public.
- The LLM vendors and models used are not disclosed in the docs read.

---

## Q14. M. Other: portals, documents, e-sign, KYC, payments, multi-language, currency, migration, NextGen

### Takeaway
Strong for "application journeys" in BFSI and education: Portals (self-service applicant sites built from Dynamic Forms), Document Designer (generated PDFs such as application forms and receipts), Document Manager (LOS checklists), signature fields, KYC connectors (IDfy, Karza), and payment fields (8 gateways) plus Razorpay, Cashfree, PayU and Juspay link connectors. The UI is moving entirely to **NextGen**: Marvin was retired on 31 Aug 2026.

### Cited Findings
- Portals are self-service application or registration sites (loan, admission, insurance) built with a drag-drop Portal Designer or HTML. They capture leads, opportunities, activities and tasks. Require a portal licence plus Forms & Processes — [Portals](https://help.leadsquared.com/leadsquared-portals/)
- Document Designer (paid; India and USA only) creates document templates mail-merged from lead, activity or opportunity fields, which leads preview and download from portals — [Document Designer](https://help.leadsquared.com/document-designer/)
- Document Manager is part of the Loan Origination System (LOS) app. It uses a checklist (Mavis DB) for verifying and uploading KYC, income and collateral documents tied to an opportunity-type workflow — [Document Manager Configuration](https://help.leadsquared.com/document-manager-configuration/)
- E-signature: an image-type CFS field set to "Use As Signature" in Dynamic Forms (drawn signature). No third-party e-sign provider is implied — [Add Signature Fields to Forms](https://help.leadsquared.com/add-signature-fields-to-forms/)
- KYC: the IDfy connector verifies PAN, Aadhaar, address and mobile, including video KYC, via forms and portals — [IDfy Connector for KYC](https://help.leadsquared.com/idfy-connector-for-kyc/)
- Payment fields in Dynamic Forms: Razorpay, PayUMoney, Paytm, PayUBiz, Easebuzz, Authorize.Net, Stripe, PayFast. A webhook is mandatory to publish — [Add a Payment Gateway to a Form](https://help.leadsquared.com/how-to-add-a-payment-gateway-to-a-form/)
- Razorpay payment-link connector: creates two custom activities (Request, Link). An automation with a webhook generates partial-payment links by default, and payments are posted as activities — [Razorpay Payment Link Generation](https://help.leadsquared.com/razorpay-payment-link-generation-in-leadsquared/)
- Multi-language UI (as documented for Marvin): Hindi, Indonesian, Portuguese (Brazil), Spanish (LatAm), Vietnamese, Arabic — [Marvin Feature Guide](https://help.leadsquared.com/marvin-feature-guide/). Marvin reached end of life on 31 Aug 2026 and redirects to NextGen (app.leadsquared.com) — [Marvin End of Life](https://help.leadsquared.com/news/marvin-end-of-life/)
- Currency: account-wide default currency format only; no multi-currency conversion found — [How to Create a Currency Field](https://help.leadsquared.com/how-to-create-a-currency-field/)
- Migration: LeadSquared advertises managed migration, business process mapping and onboarding services — [Pricing page](https://www.leadsquared.com/pricing/). Historical Created On can be preserved on import (help title) — [help sitemap](https://help.leadsquared.com/post-sitemap.xml)
- NextGen: new navigation, global search, Quick View, the LSQ1 design system, App Tabs (multiple records open in tabs), and "35%+ performance boost". Enabled for all users via account manager — [LeadSquared NextGen](https://help.leadsquared.com/leadsquared-nextgen-new-web-experience/)
- Mobile app: offline features, Lead 360, White-labelled app (add-on), CASA — [Features Supported on Android and iOS](https://help.leadsquared.com/features-supported-on-the-leadsquared-android-and-ios-apps/); [Sales CRM Pricing](https://www.leadsquared.com/sales-crm-pricing/)

### Inferences
- The LOS (loan origination) app, Document Manager, Approvals with Deviation tagging, KYC connectors and payment links together form a vertical "lending CRM" stack. This vertical depth, more than generic CRM, is LeadSquared's moat in BFSI.

### Gaps
- Whether NextGen keeps the full Marvin language list was not verified.
- Customer and student self-service portal pricing was not found.

---

## Q15. UI/UX patterns

### Takeaway
The core UX is grid-plus-tabs: **Manage Leads** (a filterable, bulk-actionable grid of up to 20 columns and 200 per page), **Smart Views** (saved filter tabs with counts across entities), a **Lead Details** page with activity history timeline, tasks, notes, audit trail and custom tabs, and the NextGen shell (global search, Quick View drawer, App Tabs). The mobile app has a configurable Lead 360 page.

### Cited Findings
- Manage Leads: quick search on flagged fields, advanced search, quick filters (20 per user), bulk update (25,000), More Actions (Merge, Change Owner), grid limit of 20 columns — [Lead Management Feature Overview](https://help.leadsquared.com/lead-management-feature-guide/); [Access Limits](https://help.leadsquared.com/access-limits-of-features/); [Change Lead Ownership](https://help.leadsquared.com/how-to-manually-assign-or-change-the-ownership-of-leads/)
- Smart Views: entity tabs, auto-refresh (configurable interval), record counts, team-assigned tabs, and daily email subscriptions — [Smart Views Feature Guide](https://help.leadsquared.com/smart-views-feature-guide/)
- Lead details: Activity History (merge activity, call recordings with play and download), Audit Trails tab, custom tabs (up to 10), and a Notespark tab. Visitor, sent-email and activity-stream history are kept 100 days — [Merge Leads](https://help.leadsquared.com/how-to-merge-leads-in-your-leadsquared-account/); [Lead Field Audit](https://help.leadsquared.com/lead-field-audit/); [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- NextGen: Global Search, Quick View, App Tabs, the LSQ1 design system, customisable grids and filters, and a network quality banner — [NextGen](https://help.leadsquared.com/leadsquared-nextgen-new-web-experience/)
- Agent Popup on inbound calls (up to 10 lead fields shown) — [Access Limits](https://help.leadsquared.com/access-limits-of-features/)
- Sep–Oct 2026 UX updates: select-all in multi-select filters, clearing dropdowns by bulk update, inline notes in activity history, a "resume draft" prompt in forms, masking sensitive custom-field data, and schedule-based distribution rules — [Platform Updates SalesCloud 2026-9](https://help.leadsquared.com/news/platform-updates-salescloud-2026-9/); [Platform Updates SalesCloud 2026-10](https://help.leadsquared.com/news/platform-updates-salescloud-2026-10/)

### Inferences
- High-velocity B2C UX is built around "my queue" Smart View tabs plus click-to-call and agent popups, rather than pipeline boards. That fits telecalling-heavy Indian sales floors.

### Gaps
- Screens were not visually inspected (text only).
