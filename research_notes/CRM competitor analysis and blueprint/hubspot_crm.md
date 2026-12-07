# HubSpot CRM: Feature Dossier (as of December 2026)

Research date: 2026-12-07. Sources are official HubSpot pages: the knowledge base (KB), developer docs, pricing pages, the legal product and services catalog, company news and Spotlight. KB "last updated" dates are given where the page showed one. **Verified** = stated on a cited official page. **Inferred / prior knowledge** = not re-verified in this session and listed only under Inferences or Gaps.

Big 2026 context changes a competitor must know:
- **Commerce Hub was rebranded and expanded into "Revenue Hub"** (June 2026): quotes/CPQ, contracts, billing, payments.
- Seat types are now **Core / Sales / Service / Revenue / View-Only / Partner**.
- HubSpot runs two account models: "seat-based" and "Flexible Seats & Credits".
- AI is metered through **HubSpot Credits**, with outcome-based pricing for agents.
- The Fall 2026 Spotlight added redesigned CRM records (private beta), Agent Hub, HubSpot Work, and the HubSpot MCP Server.

---

## Pricing, seats, credits and onboarding fees (USD)

### Takeaway
HubSpot is a free CRM (2 users, 1,000 contacts) plus per-seat Starter (list $20, promo $7) and Professional/Enterprise tiers. Pro and Enterprise have mandatory one-time onboarding fees ($1,500–$7,000). AI usage is metered in HubSpot Credits at $0.01 each, and the included monthly allotment depends on tier.

### Cited Findings
**Seat list prices (per seat per month), from the legal catalog**

| Seat | Starter | Professional | Enterprise |
|---|---|---|---|
| Core | $20 | $50 | $75 |
| Sales | n/a | $100 | $150 |
| Service | n/a | $100 | $150 |
| Revenue | n/a | $95 | $140 |
| View-Only | free | free | free |
| Partner | free | free | free |

- Core seats are priced at the account's highest subscription level. — [HubSpot Product & Services Catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog)

**Free tier**
- $0, up to 2 users, no credit card. — [Pricing: CRM](https://www.hubspot.com/pricing/crm)
- Free includes 1,000 contacts with no time limit, plus 1,000 records across the other standard object types. — [Pricing: CRM Enterprise page](https://www.hubspot.com/pricing/crm/enterprise?term=annual)
- The catalog sets a contacts limit of 1,000 for free accounts and 15 million for paid accounts. — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)

**Starter**
- Limited-time promo for new customers: $7/seat/month paid annually upfront, or $10/seat month-to-month. List price is $20. Includes 500 credits. — [Pricing: CRM](https://www.hubspot.com/pricing/crm)

**Smart CRM**
- Professional $45/$50 per seat (the page doesn't say which figure is annual and which is monthly) with 3,000 credits. Enterprise $75 per seat with 5,000 credits. — [Pricing: Smart CRM](https://www.hubspot.com/pricing/smart-crm)

**Sales Hub and Service Hub**
- Professional $90 (annual commitment) / $100 per seat, with a $1,500 onboarding fee and 3,000 credits.
- Enterprise $150 per seat, with a $3,500 onboarding fee and 5,000 credits.
- Sources: [Pricing: Sales](https://www.hubspot.com/pricing/sales/enterprise?products=sales-hub-professional_1&term=annual); [Pricing: Service](https://www.hubspot.com/pricing/service/enterprise?term=annual)

**Marketing Hub**
- Professional from $800/month, including 3 Core seats (extra seats $45). Includes 2,000 marketing contacts, 3,000 credits, and a $3,000 onboarding fee.
- Enterprise from $3,600/month, including 5 Core seats (extra seats $75). Includes 10,000 marketing contacts, 5,000 credits, and a $7,000 onboarding fee.
- Starter includes 1,000 marketing contacts.
- Source: [Pricing: Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual)

**Data Hub**
- Professional from $720–$800/month (1 Core seat, 5,000 credits).
- Enterprise from $2,000/month (1 Core seat, 10,000 credits).
- Source: [Pricing: Data Hub](https://www.hubspot.com/pricing/data/enterprise?term=annual)

**Revenue Hub**
- Promo for new customers billed annually: Professional $57/seat (list $95), Enterprise $98/seat (list $140). — [Pricing: Sales](https://www.hubspot.com/pricing/sales/enterprise?products=sales-hub-professional_1&term=annual)

**HubSpot Credits**
- Included per month:
  - Smart CRM, Marketing, Sales, Service, Content, Revenue: Starter 500, Pro 3,000, Ent 5,000.
  - Data Hub and Customer Platform: Starter 500, Pro 5,000, Ent 10,000.
  - Allotments are not additive across hubs; the account gets the highest one.
- Pricing: pay-as-you-go at $0.010 per credit, billed in 10-credit increments; capacity packs are $10 per 1,000 credits per month.
- Source: [Catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog)
- Credits reset monthly and do not roll over. — [KB: Understand HubSpot credits and billing (updated 2026-11-12)](https://knowledge.hubspot.com/account-management/understand-hubspot-credits-and-billing)
- Only paid seats (Core, Sales, Service, Revenue) and Partner seats can consume credits. — same KB page
- Packs bought on or after 2026-09-16 default to pay-as-you-go overage; earlier packs default to auto-upgrade. — same KB page
- Once packs are purchased, an account-level spend cap is set to 50% above monthly credits. Feature-level and action-level caps also exist, e.g. for buyer intent and Customer Agent. — same KB page
- When credits run out with no packs, usage features pause until the reset date. — same KB page
- Outcome-based agent pricing: Customer Agent costs 50 credits per resolution and Prospecting Agent costs 100 credits per recommended lead. — [HubSpot company news](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete) (search-result summary; the page itself was not fetched)
- Buying at least one Service seat includes 14 days of unlimited free Customer Agent use. — [Pricing: Service](https://www.hubspot.com/pricing/service/enterprise?term=annual)
- Two account models exist:
  - Seat-based accounts: pipelines are Free 0 / Starter 15 / Pro 100 / Ent 350.
  - "Flexible Seats & Credits" accounts: Pro also gets 350.
  - Source: [KB: Set up and customize pipelines](https://knowledge.hubspot.com/object-settings/set-up-and-customize-pipelines)

### Inferences
- The pricing pages render two prices per tier (e.g. $90 and $100). The lower figure is very likely the annual-commitment price; the Service page labels "Commit annually" next to it.
- Pricing pages render checkmark features as images, so tier inclusion for many features could not be machine-extracted. A human pass over the comparison tables is recommended.

### Gaps
- Content Hub pricing was not fetched.
- Customer Platform bundle pricing was not fetched.
- Smart CRM onboarding fees were not listed.
- Non-USD prices were not collected.
- The per-feature credit rate sheet (Breeze Intelligence enrichment, Data Agent, buyer intent, data studio) is referenced by the KB but was not retrieved. A third-party claim of about $0.10 per Data Agent answer is unverified.

---

## A. Leads

### Takeaway
HubSpot separates the **Contact** (a person, free) from the **Lead** object (a Sales Hub Pro+ sales-qualification record associated to a contact or company, with its own pipeline and stages). Assignment uses the workflow "Rotate record to owner" action (Pro+). Scoring uses the new lead scoring tool: fit, engagement or combined scores, AI-generated in Marketing Enterprise. Dedupe is automatic on email (contacts) and domain (companies), plus a Manage duplicates tool.

### Cited Findings
**Leads object**
- Requires Sales Hub Pro or Enterprise and must be activated. — [KB: Manage leads in prospecting workspace (updated 2026-09-25)](https://knowledge.hubspot.com/prospecting/manage-leads-in-the-prospecting-workspace)
- Leads are associated to contacts or companies. — same page
- Stages include terminal "Qualified" and "Disqualified"; other stages count as open. — same page
- Editing stage or owner after a lead reaches Qualified or Disqualified requires Super Admin. — same page
- Unowned leads don't show in the sales workspace. — same page
- Preset views: Open leads, Target Accounts, Recent Activity, Not in Sequence, All. — same page
- Leads in a custom pipeline aren't eligible for default lead stage automation. — [KB: Pipelines](https://knowledge.hubspot.com/object-settings/set-up-and-customize-pipelines)

**Rotate record to owner (workflow action)**
- Assigns records to paid users, using the owner property or any custom HubSpot user property. — [KB: Assign and rotate record owners using workflows](https://knowledge.hubspot.com/workflows/assign-and-rotate-record-owners-using-workflows) (search snippet)
- Targets can be specific users or teams, with **load balanced, round robin, or random** distribution. — same page
- Eligible users must be active with a Sales or Service Pro/Ent seat. Core and View-only seat holders, and users who haven't accepted their invite, are greyed out. — same page
- Leads and deals need Sales Hub Pro+; tickets need Service Hub Pro+. — same page
- If no eligible user exists, no owner is assigned. — same page
- Only one object is rotated at a time "to ensure fairness." — same page

**Lead scoring tool** (KB updated 2026-11-16) — [KB: Understand the lead scoring tool](https://knowledge.hubspot.com/scoring/understand-the-lead-scoring-tool)
- Available in Marketing Hub or Sales Hub Pro/Ent.
- Supported objects:
  - Contacts (Marketing Hub only): engagement, fit or combined scores.
  - Companies: engagement, fit or combined.
  - Deals (Sales Hub only): combined scores only.
- AI-generated contact fit and engagement scores require Marketing Enterprise and need at least 50 contacts (25 converted and 25 not converted).
- Mechanics:
  - Scores are built from score groups of property rules and event rules. Each rule adds or subtracts points.
  - Event rules can use frequency or time-frame filters.
  - Rules on the same property or event combine with AND logic.
  - Overall and per-group score caps can be set.
- Labels:
  - Engagement and fit scores get High, Medium or Low labels.
  - Combined scores use an A1–C3 matrix (A = high fit, 1 = high engagement).
- Engagement decay can run every 1, 3, 6 or 12 months.
- Score count limits:
  - Sales Hub: Pro 5, Ent 10. — [Pricing: Sales](https://www.hubspot.com/pricing/sales/enterprise?products=sales-hub-professional_1&term=annual)
  - Marketing Hub: Pro 5, Ent 50 with AI recommendations. — [Pricing: Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual)

**Automatic deduplication** (KB updated 2026-10-02) — [KB: Deduplication of records](https://knowledge.hubspot.com/records/deduplication-of-records)
- Contacts dedupe on Email:
  - Manual creation of a duplicate email is blocked.
  - Forms and imports update the existing contact.
  - A secondary email used as the import identifier can replace the primary email.
- Companies dedupe on primary domain:
  - Imports check both primary and secondary domains.
  - Companies created via the API or third-party sync apps are **not** deduped by domain.
- Imports with a Record ID column update existing records.
- Up to **10 custom unique-value properties per object**. Uniqueness is enforced on manual edits, imports and visitor conversion, but **not on forms**.

**Manage duplicates tool** (KB updated 2026-10-23) — [KB: Manage duplicate records](https://knowledge.hubspot.com/records/manage-duplicate-records)
- Subscriptions:
  - Individual review: any hub Pro/Ent, up to 10,000 pairs.
  - Bulk management: Data Hub Pro (30,000 pairs) or Data Hub Ent (100,000 pairs).
- Covers contacts and companies only.
- Detection:
  - Runs daily and on record creation.
  - Default contact properties: name, email, phone, zip, company name.
  - Default company properties: domain, name, country, phone, industry.
  - Results are filterable by a "duplicate model" similarity score.
  - Up to 2 custom matching rules per object, with up to 9 properties each.
- Merging:
  - Bulk merge criteria: most recent or oldest engagement, created first or last, most recently updated.
  - Custom merge rules: up to 5 ordered criteria (property conditions, most associations, most activities, highest fill rate) plus up to 20 property overrides.
  - **Merges can't be undone.** Rejected pairs can be rolled back within 14 days.
  - An audit log shows auto-merged records.
- "Primary record merge rules" are in public beta (Fall 2026). — [Spotlight](https://www.hubspot.com/spotlight)

**Prospecting Agent**
- Billed per recommended lead (100 credits). — [HubSpot news](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete)
- Updated in the Fall 2026 Spotlight. — [Spotlight](https://www.hubspot.com/spotlight)

### Inferences
- Unverified, from prior knowledge:
  - Lifecycle stage is a default contact/company property (Subscriber → Lead → MQL → SQL → Opportunity → Customer → Evangelist → Other). Lead Status is a separate default property.
  - "Original Source" and "Original Source Drill-Down 1/2" are auto-populated, read-only source-tracking properties.
  - Collected forms capture non-HubSpot forms.
  - The legacy "HubSpot Score" property was being replaced by the scoring tool, with a retirement planned around 2025.
- The architecture pattern worth copying: a Lead is a separate object with its own pipeline and stages, linked to a person or account. This avoids overloading contact lifecycle with sales workflow.

### Gaps
- Not verified: the legacy HubSpot score retirement date, original-source property definitions, lifecycle stage default values, property validation rule tiers, and Breeze Intelligence enrichment credit cost per record.
- The "create leads" methods article and the lead stage automation details were not fetched.

---

## B. Contacts and companies (associations, custom objects, segments)

### Takeaway
Associations are many-to-many with labels (Pro+, up to 50 labels per object pair) and very high per-record caps. Custom objects are Enterprise-only (10 definitions, 1M records on Smart CRM Enterprise). Custom properties are capped at 1,000 per object on Pro/Ent. Segments (lists) come in active and static forms with tiered caps.

### Cited Findings
**Association labels** (KB updated 2026-08-31) — [KB: Association labels](https://knowledge.hubspot.com/object-settings/create-and-use-association-labels)
- Available on any hub at Pro/Ent.
- Up to 50 labels per object pair.
- Labels can be single (e.g. "Colleague") or paired (e.g. Manager/Employee, Parent/Child); a pair counts as one label.
- Each direction can carry an optional per-label cardinality limit.
- Contacts have a primary-company association that can be used in segment filters.

**Association caps** — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- Per record, per association type: Free 10,000; paid 250,000.
- Exceptions:

| Association | Limit |
|---|---|
| Associated records per engagement | 1,000 |
| Contacts, companies or tickets per deal | 1,000 each |
| Line items per deal | 10,000 |
| Deals per contact | 10,000 |
| Quotes per deal | 100 |
| Associations defined per custom object type | 9 |

**Custom objects**
- Enterprise of any hub or Smart CRM. — [KB: Create custom objects (updated 2026-10-20)](https://knowledge.hubspot.com/object-settings/create-custom-objects)
- Setup: singular and plural names, a required primary display property (optionally unique), optional secondary display properties, association definitions, and optional pipelines. — same page
- Smart CRM Enterprise: up to 10 custom object definitions and 1,000,000 records. — [Pricing: Smart CRM](https://www.hubspot.com/pricing/smart-crm)

**Properties** — [Pricing: Smart CRM](https://www.hubspot.com/pricing/smart-crm)
- Custom properties: 1,000 per object (Pro and Ent).
- Calculated properties: Pro 40, Ent 200.
- Object tags: Pro 50, Ent 100.
- Picklist properties allow up to 1,000 values. — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)

**Segments (active / static)** — [Pricing: Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual)
- Free 50 / 1,000.
- Starter 1,200 / 1,200.
- Pro and Ent 2,000 / 2,000.
- Enterprise can split a segment into up to 10 random sub-segments.

**Account caps** — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- 2,500 users.
- 100 domains.

**Restore**
- Deleted records (including custom objects) are restorable for 90 days on all plans, up to 10,000 at a time. — [KB: Restore deleted records (updated 2026-10-07)](https://knowledge.hubspot.com/records/restore-deleted-records)
- GDPR and permanent deletions can't be restored; the purge takes up to 30 days. — same page

### Inferences
- Unverified, from prior knowledge:
  - Contacts are auto-associated to a company by email domain (a toggleable setting).
  - Parent/child companies are implemented as a paired association label.
  - Teams scope record access.
- Copy-worthy model: one generic "object + property schema + association-type registry with labels and cardinality" serves both standard and custom objects.

### Gaps
- Not fetched: the KB page on auto-association by domain, timeline customization, and segment limits for Sales and Service Hub specifically.
- Custom object limits for non-Smart-CRM Enterprise hubs were not individually confirmed.

---

## C. Deals

### Takeaway
Deals live in pipelines (Starter 15 / Pro 100 / Ent 350 per account, shared across objects). Stages carry probability for weighted amounts. Conditional and required stage properties and pipeline rules (edit access and approvals) are configurable. Forecasting is Sales/Service Pro+ with categories (Pipeline / Best case / Commit / Closed won). Deal journey analytics is Enterprise-only.

### Cited Findings
**Pipelines** — [KB: Set up and customize pipelines](https://knowledge.hubspot.com/object-settings/set-up-and-customize-pipelines)
- Pipeline limits: Free 0 custom pipelines, Starter 15, Pro 100, Ent 350.
- Custom pipelines are shared across all objects; each object's default pipeline is excluded from the count.
- Each deal stage has a probability (preset or custom). Board view uses it for weighted amounts.
- Per-stage conditional properties appear when a record is created in or moved to that stage. Properties can be marked required, which blocks saving until filled. Read-only and calculated properties can't be stage properties.
- The Pipeline Rules tab controls editing access and requires approvals. Rules can be cloned with the pipeline.
- The Automate tab holds templated or custom pipeline automations.
- Ticket "statuses" work the same way as deal stages.

**Forecast tool** (KB updated 2026-09-09) — [KB: Set up the forecast tool](https://knowledge.hubspot.com/forecast/set-up-the-forecast-tool)
- Available in Sales or Service Pro/Ent.
- Amount display: weighted (amount × probability), total, or legacy forecast amount (accounts created before 2024-03-20 only).
- Categories: Not forecasted, Pipeline, Best case, Commit, Closed won. Stages map to categories, and the mapping can be automated.
- Reps can override the category per deal.
- Period is monthly or quarterly; changing it resets goals and submissions.
- A submission-status indicator flags stale forecasts (default 8 days, max 31).
- Goals use the "Forecastable Revenue" template.

**Sales Hub tier differences** — [Pricing: Sales](https://www.hubspot.com/pricing/sales/enterprise?products=sales-hub-professional_1&term=annual)
- Forecasting: Pro has default and custom forecasting; Ent adds team hierarchies.
- Playbooks: Pro 5, Ent 5,000.
- Deal journey analytics (Ent): 10 stages, 10 steps, 36 months or 20M events.

**Fall 2026 additions**
- "Deal Progression" is in public beta. — [Spotlight](https://www.hubspot.com/spotlight)

### Inferences
- Unverified, from prior knowledge:
  - "Date entered / date exited / cumulative time in stage" properties are auto-created per stage.
  - Closed-lost reason and closed-won reason are default deal properties.
  - Deal splits and deal tags are Sales Hub Enterprise features.
  - Board view supports drag-drop with card customization.
- Copy-worthy: stage objects with probability, required-field gating, pipeline rules, and a forecast-category mapping layer.

### Gaps
- Deal splits, deal tags, @mentions, and stage history property names were not verified this session. The pricing page lists "deal splits" but tier checkmarks were not extractable.

---

## D. Activities and scheduling

### Takeaway
Activities (tasks, calls, meetings, notes, emails) are engagement objects associated to records. Each engagement can link to up to 1,000 records. Meeting scheduling pages come in three types: one-on-one (free), group and round robin (Sales/Service Starter+), with Google and Office 365 calendar sync.

### Cited Findings
**Scheduling pages** (KB updated 2026-10-20) — [KB: Scheduling pages](https://knowledge.hubspot.com/meetings-tool/create-and-edit-scheduling-pages)
- Meeting types:
  - One-on-One: any plan.
  - Group: shows slots when all members are free.
  - Round robin: shows each member's availability. With a "meeting rotation," only the next-in-rotation user's slots are shown. "Prioritize contact owner" routes known contacts to their owner.
  - Group and round robin require Sales or Service Starter+.
- Team members need an assigned Sales or Service seat, an activated meetings tool, and a connected calendar.
- Core and free users get one branded one-on-one page; View-Only users get none.
- Calendar sync with Gmail and Office 365 drives availability.
- Booking rules: buffers, minimum notice, increments, date range (custom up to 10 weeks), CAPTCHA, domain blocking, and custom questions (seat required).
- Pages can be shared as a link, pop-up, or embed.

**Limits**
- Associated records per engagement (note, meeting, task, email): 1,000. — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- Free tier: 1 meetings link, 3 templates, 3 snippets. — [Pricing: Sales](https://www.hubspot.com/pricing/sales/enterprise?products=sales-hub-professional_1&term=annual)

### Inferences
- Unverified, from prior knowledge:
  - Tasks support queues and repeat intervals (recurring tasks).
  - Gmail and Outlook email logging and tracking come via the extension or add-in.
  - Email send-later scheduling exists.
  - Weighted round-robin for meetings was not documented in the KB page.

### Gaps
- Task queues, recurring tasks, and calendar/email sync KB pages were not fetched.

---

## E. Communication channels

### Takeaway
The conversations inbox / help desk unifies email, chat, bots, WhatsApp, Messenger and calling. Native WhatsApp needs Marketing or Service Pro+ and uses Meta's coexistence/Business account model. Template messages are capped at 1,000 per month. Native calling gives 500 / 3,000 / 12,000 minutes (Starter / Pro / Ent) plus transcription hours.

### Cited Findings
**Native WhatsApp** (KB updated 2026-11-05) — [KB: Connect WhatsApp](https://knowledge.hubspot.com/inbox/connect-whatsapp-to-the-conversations-inbox)
- Requires Marketing or Service Pro/Ent.
- Requirements:
  - A WhatsApp Business number set up in both the Business App and HubSpot via "coexistence".
  - Meta Business Manager admin rights.
  - A number that can receive voice calls, isn't IVR, and isn't connected to another integration.
- Connection path: Settings > Inbox & Help Desk > Channels > WhatsApp > Connect phone number. Choose the destination inbox and routing.
- Limits:
  - Up to 25 numbers per WhatsApp Business account.
  - No history sync.
  - Messages then appear only in HubSpot.
  - More than 50 business-initiated conversations per day requires a verified Meta Business.
- Messaging rules:
  - A 24-hour session window follows the customer's last reply. Outside it, only approved templates can be sent.
  - Template messages are capped at 1,000 per month, shared across accounts.
  - Meta conversation fees apply (not listed by HubSpot).
- Marketing and Service Pro/Ent: "Up to 1,000 messages/month." — [Pricing: Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual)

**Calling**
- Minutes: Starter 500, Pro 3,000, Ent 12,000.
- HubSpot phone numbers: Starter 1, Pro up to 3, Ent up to 5.
- Transcription: Pro 750 hours/month, Ent 1,500 hours/month.
- Source: [Pricing: Service](https://www.hubspot.com/pricing/service/enterprise?term=annual)
- The catalog says Sales Pro and Service Pro each include up to 3,000 minutes per account per month, and limits are not additive. — [Catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog)
- Conversation intelligence with tracked terms is listed for Sales Ent. — [Pricing: Sales](https://www.hubspot.com/pricing/sales/enterprise?products=sales-hub-professional_1&term=annual)

**SMS**
- Messages over 160 GSM-7 characters split into 153-character segments.
- UCS-2 (e.g. emoji) messages are limited to 70 characters; longer ones split into 67-character segments.
- Source: [Catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog)

**Inbox and chat** — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- Up to 200 shared inboxes, 1,000 chatbots, 1,000 chat widgets, and 650 hosted email channels.
- Routing for live chat, bots and team email goes only to paid Sales or Service seats.
- Service Ent live chat capacity: up to 99 active chats. — [Pricing: Service](https://www.hubspot.com/pricing/service/enterprise?term=annual)

**Sequences**
- 5,000 per account on both tiers.
- Daily sends per user: Pro 500, Ent 1,000.
- Enterprise sequences can be triggered from workflows.
- Source: [Pricing: Sales](https://www.hubspot.com/pricing/sales/enterprise?products=sales-hub-professional_1&term=annual)

**Social**
- Connected accounts and posts: Pro 50 accounts / 10K posts per month, Ent 300 / 10K. — [Pricing: Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual)

### Inferences
- Unverified, from prior knowledge:
  - Marketing SMS is a paid add-on in Marketing Pro+.
  - Facebook Messenger and Instagram DMs connect as inbox channels.
  - The Calling Extensions SDK lets third-party providers (Aircall, RingCentral, etc.) embed calling.
  - Call recording requires consent settings.

### Gaps
- The calling KB URL returned 404, so not verified: calling country support, recording consent, SDK mechanics, SMS add-on pricing, and the Messenger/Instagram channel tiers.

---

## F. Workflows and automation

### Takeaway
Workflows are object-based (contacts, companies, deals, tickets, leads, custom objects, quotes and more). Tier caps are Starter 50 (restricted), Pro 300, Ent 1,000. Webhook and custom-code actions require Data Hub Pro+. Both retry failed calls for up to 3 days with backoff capped at 8 hours.

### Cited Findings
**Workflow limits**
- Sales Hub: Starter 50 (restricted triggers and actions), Pro 300, Ent 1,000 (Ent adds quote-based workflows and workflow health monitoring). — [Pricing: Sales](https://www.hubspot.com/pricing/sales/enterprise?products=sales-hub-professional_1&term=annual)
- Marketing Hub: Pro "up to 300 workflows for 10 teams", Ent "up to 1,000 workflows for 300 teams". — [Pricing: Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual)

**Send a webhook action** (KB updated 2026-10-20) — [KB: Webhooks in workflows](https://knowledge.hubspot.com/workflows/how-do-i-use-webhooks-with-hubspot-workflows)
- Requires Data Hub Pro/Ent.
- Methods: POST (all properties or a custom body) or GET (query parameters). HTTPS is mandatory.
- JSON responses can map output fields.
- Auth options:
  - Request signature: `X-HubSpot-Signature`, a SHA-256 hash of app secret + method + URI + body.
  - API key: in a header or query parameter.
- Optional action-level rate limiting (executions per second, minute or hour) also throttles downstream actions.
- Retry behavior: **retries for up to 3 days starting 1 minute after failure, with growing intervals capped at 8 hours.** 4XX responses are not retried except 429, which honors Retry-After (in milliseconds).
- Webhook calls from workflows don't count toward API limits. — [Dev usage guidelines](https://developers.hubspot.com/docs/developer-tooling/platform/usage-guidelines)

**Custom code actions** — [Dev docs: Custom code actions](https://developers.hubspot.com/docs/api/workflows/custom-code-actions)
- Requires Data Hub Pro/Ent. Node.js is supported; Python is in beta.
- Node runtime: Node 24 is required. No new Node 20 actions as of 2026-11-03; upgrade deadline 2026-11-17.
- Limits:
  - 20-second runtime.
  - 128 MB memory.
  - Secrets as environment variables, 1,000 characters total.
  - String outputs capped at 65,000 characters.
- Preloaded libraries include `@hubspot/api-client`, axios, lodash, and others.
- Rate-limit, 429 and 5XX errors are retried for up to 3 days with the same backoff, if the error is rethrown.
- Rate-limit control matches the webhook action.

**Webhook triggers and Agent Builder** — [Pricing: Data Hub](https://www.hubspot.com/pricing/data/enterprise?term=annual)
- Webhook workflow triggers: Pro up to 10, Ent up to 100 (table mapping inferred).
- Agent Builder: Starter gets simple automation; Pro/Ent get event-based triggers.
- Fall 2026: Agent Builder can convert existing workflows into "agentic workflows." — [Spotlight](https://www.hubspot.com/spotlight)

### Inferences
- Unverified, from prior knowledge:
  - Enrollment triggers can be filter-based, event-based, schedule-based, or manual.
  - Re-enrollment is configurable per trigger.
  - Branches include if/then, value-equals, and AI branch.
  - Delays can be relative, until a date, or until an event.
  - Action logs and enrollment history are available per workflow.
  - Developers can define custom workflow actions via app definitions.

### Gaps
- Not verified: workflow trigger types, re-enrollment rules, approvals/escalation actions, AI branch details, per-tier Service and Data workflow caps, and the custom workflow actions developer API.

---

## G. Marketing

### Takeaway
Marketing Hub prices by marketing contacts plus seats. Email send caps are 5x / 10x / 20x the contact tier per month. Ads, segments, attribution and journey analytics scale by tier; multi-touch attribution and customer journey analytics are Enterprise-only.

### Cited Findings
**Email**
- Free: 2,000 sends per month with branding.
- Paid: Starter 5x, Pro 10x, Ent 20x the contact tier per month.
- A dedicated-IP add-on allows unlimited sends.
- Sources: [Pricing: Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual); [Catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog)

**Ads** — [Pricing: Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual)
- Connected accounts: Free/Starter 3, Pro/Ent 500.
- Retargeting audiences: 2 / 2 / 5 / 15.
- Conversion events: Starter 5, Pro 50, Ent 100.

**Campaigns and analytics** — [Pricing: Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual)
- Campaigns: Pro 5,000, Ent 10,000.
- Multi-touch attribution (Ent): up to 10,000 interactions per contact.
- Customer journey analytics (Ent): 15 stages, 60 months or 20M events.
- Custom events (Ent): 500 definitions, 30M completions per month.
- Multi-account management (Ent): up to 30 accounts.

**Forms and pages** — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- Forms 10,000, collected forms 10,000, landing pages 10,000, website pages 10,000, blog posts 10,000.

**Fall 2026 additions** — [Spotlight](https://www.hubspot.com/spotlight)
- Marketing Studio, Campaign Agent, Content Agent and Nurture Agent are in public beta.
- AEO prompts (beta) are listed on pricing: Pro 25, Ent 50.

### Gaps
- Not verified: the attribution model list, ad lead-sync mechanics per network, and SMS marketing add-on pricing.

---

## H. Service

### Takeaway
Service Hub provides tickets, help desk workspace, knowledge bases, surveys, health scores, playbooks and the Customer Agent (credit-billed per resolution).

### Cited Findings
**Service Hub tier limits** — [Pricing: Service](https://www.hubspot.com/pricing/service/enterprise?term=annual)
- Knowledge bases: Pro 1 KB with 2,000 articles; Ent 25 KBs with 10,000 articles.
- Private KB access groups: Pro 2, Ent 100.
- Macros: Pro 500, Ent 1,500.
- Health scores: 50.
- Surveys: 50 NPS, 50 CES, 100 CSAT, 100 custom.
- Playbooks: Pro 5, Ent 5,000.

**Customer Agent**
- Billed at 50 credits per resolution. — [HubSpot news](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete)
- Fall 2026 updates: voice (public beta), batch testing, payment links, handoff. Knowledge Base Agent is in public beta. — [Spotlight](https://www.hubspot.com/spotlight)

**KB account caps**
- 10,000 articles per account, 1,000 categories per KB, 5,000 tags. — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)

### Inferences
- Unverified, from prior knowledge:
  - SLAs (time to first response, time to close) are Service Pro+.
  - The customer portal is Pro+.
  - The help desk workspace replaced the inbox for tickets.
  - The customer success workspace is Enterprise.

### Gaps
- SLA, customer portal and help desk KB pages were not fetched; tier checkmarks were not extractable from pricing.

---

## I. Reporting

### Takeaway
Reporting scales by tier:
- Dashboards: Free 10 / Starter 30 / Pro 75 / Ent 100, each holding 50 reports.
- Custom reports: Pro 100 (10M events per query), Ent 500 (100M events per query).
- Data studio datasets in Data Hub (credit-metered).

### Cited Findings
**Dashboards and custom reports**
- Limits as in the takeaway. — [Pricing: Smart CRM](https://www.hubspot.com/pricing/smart-crm); [Pricing: Marketing](https://www.hubspot.com/pricing/marketing/enterprise?term=annual)

**Data studio** — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- 200 datasets on both Pro and Ent.
- Columns per dataset: Pro 150, Ent 250 (AI columns 25 / 50; formula columns 25 / 50).
- 5 joined sources per dataset.
- External rows stored: Pro 10M, Ent 30M.
- 10 GB of external ingest.

**Data studio credits**
- 25, 75 or 200 credits per dataset use, by source size (under 500k rows / 500k–5M / over 5M). — [Catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog)

**Warehouse integrations**
- Bi-directional Snowflake, BigQuery and S3 on Data Hub Enterprise. — [Pricing: Data Hub](https://www.hubspot.com/pricing/data/enterprise?term=annual)
- Fall 2026: Snowflake sync and S3 export are in public beta; HubSQL Public API is in private beta. — [Spotlight](https://www.hubspot.com/spotlight)

### Gaps
- Not verified: report builder mechanics (single vs cross-object, funnels), scheduled email reports, and export limits.

---

## J. Permissions and security

### Takeaway
Record permissions are per object with View, Edit, Delete and Merge each scoped to All, Team, Own, or None (plus an "Unassigned" checkbox). Create and bulk delete are separate toggles, and "Communicate" is separate from View. Assets can be partitioned by team or user. Sensitive Data (with HIPAA support) is Enterprise-only.

### Cited Findings
**Permission model** (KB updated 2026-11-13) — [KB: User permissions guide](https://knowledge.hubspot.com/user-management/hubspot-user-permissions-guide)
- Per-object View, Edit, Delete and Merge, each scoped to All / Their team's / Their own / None. None isn't offered for View.
- An "Unassigned" checkbox adds unowned records to a user's scope.
- Ownership can be based on custom user properties.
- Create is a separate toggle and doesn't govern workflow, form or integration creation.
- Emails, calls and meetings need "Communicate"; notes and tasks are allowed with View.
- Permission tabs: CRM, Marketing, Sales, Service, Revenue, Data Management, Automation, Reporting, AI, Account, Partner.
- Super Admin can't be modified.
- Sensitive permissions include Audit log access, Export/Approve exports, Permanently delete contacts, and Edit property settings.
- Asset partitioning by team or user covers templates, sequences, documents and playbooks. Blog and page partitioning needs Content or Marketing Enterprise.

**Seats and users**
- A seat type is not the same as permissions. — same KB page
- Up to 2,500 users per account. — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)

**Sensitive data and compliance**
- Sensitive Data is available only with an Enterprise subscription. — [Catalog](https://legal.hubspot.com/hubspot-product-and-services-catalog)
- Sensitive and Highly Sensitive properties get app-layer encryption, field-level access control and audit logging. — [KB: Store sensitive data](https://knowledge.hubspot.com/account-security/store-sensitive-data) (search summary)
- HIPAA data requires the covered-entity / business-associate checkboxes. — same page
- Data hosting regions: US (East/West), Canada, Australia, and EU (Germany). — [KB: Cloud infrastructure FAQ](https://knowledge.hubspot.com/account-security/hubspot-cloud-infrastructure-and-data-hosting-frequently-asked-questions) (search summary)
- The Trust Center lists SOC 2 Type II, SOC 3, a first SOC 1 report, and a 2026 HIPAA attestation. — [Trust Center](https://trust.hubspot.com/) (search summary)

**Sandboxes**
- Standard sandbox on Smart CRM Ent: 1 sandbox, with imports of up to 200K records per type. — [Pricing: Smart CRM](https://www.hubspot.com/pricing/smart-crm)

### Inferences
- Unverified, from prior knowledge:
  - Field-level property edit restrictions and team-hierarchy access are Enterprise.
  - SSO is Pro/Ent depending on hub.
  - 2FA is available on all tiers and can be required.
  - Login history and audit logs are Enterprise.

### Gaps
- Not verified: SSO, 2FA, session controls, team hierarchy and field-level permission tiers. The field-level permissions article was linked but not fetched.

---

## K. Extensibility and API

### Takeaway
Private apps get 100 requests per 10 seconds (Free/Starter) or 190 (Pro/Ent), with daily caps of 250k / 625–650k / 1M. Public OAuth apps get 110 requests per 10 seconds per install. App webhooks retry 10 times over 24 hours, with a 5-second timeout and batches of up to 100 events.

### Cited Findings
**API rate limits** — [Dev: Usage guidelines](https://developers.hubspot.com/docs/developer-tooling/platform/usage-guidelines)

| Tier | Per 10 seconds (per app) | Per day (per account) |
|---|---|---|
| Free / Starter | 100 | 250,000 |
| Professional | 190 | 625,000 |
| Enterprise | 190 | 1,000,000 |

- The API Limit Increase add-on gives 250 requests per 10 seconds and +1M per day, with a maximum of 2 purchases.
- Public OAuth apps: 110 requests per 10 seconds per installing account. This excludes Search, and the add-on doesn't raise it.
- Error rate should stay under 5% of daily requests.
- The daily limit resets at midnight in the account's time zone.
- Custom events: 500 definitions, 30M completions per month, 1,250 requests per second on the send endpoint.
- Up to 1,000 webhook subscriptions per app.

**Conflicting figures**
- The catalog lists Pro at 650,000 per day, and capacity packs at $500/month each raising the burst to 350/600 (Free/Starter) and 440/690 (Pro/Ent). — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- This contradicts the developer docs (625,000 per day; 250 per 10 seconds). The catalog page also contradicts itself.

**App webhooks** — [Dev: Webhooks guide](https://developers.hubspot.com/docs/api-reference/latest/webhooks/guide)
- These endpoints apply to legacy public apps; project apps use a configuration file and the webhook journal APIs.
- Events:
  - Create, delete, restore and merge for contacts, companies, deals, tickets, products and line items.
  - Property change, association change (fires for both sides), contact privacy deletion, and conversations events.
- Delivery: POST of a JSON array (fewer than 100 events). Events may arrive out of order or duplicated; use `occurredAt` and `eventId`.
- **Retries up to 10 times over 24 hours**, on connection failure, a response over 5 seconds, or any 4xx/5xx.
- Signature: SHA-256 hash of secret + body.
- Concurrency defaults to 10 in-flight requests per installed account, configurable via `maxConcurrentRequests` (value must be over 5).

**Imports**
- 500 imports per day; 10M rows per day via UI and 80M rows per day via API. — [Pricing: Smart CRM](https://www.hubspot.com/pricing/smart-crm)

**Salesforce integration**
- 500 field mappings and 10,000 owners. — [Pricing: Smart CRM](https://www.hubspot.com/pricing/smart-crm)

**Data sync**
- 100+ apps. Updates per month across Data Hub apps: Pro 10M, Ent 25M. — [Pricing: Data Hub](https://www.hubspot.com/pricing/data/enterprise?term=annual); [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- Integration polling interval must be at least 5 minutes. — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)

**Serverless**
- 100 serverless endpoints (Content Hub Enterprise). — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)

**Platform versions**
- Developer platform versions 2025.2 and 2026.03 are referenced. — [Dev: Usage guidelines](https://developers.hubspot.com/docs/developer-tooling/platform/usage-guidelines)

**Fall 2026**
- HubSpot MCP Server, Agent CLI (public beta), and AI connectors in the Marketplace. — [Spotlight](https://www.hubspot.com/spotlight)

### Inferences
- Unverified, from prior knowledge:
  - The CRM v3 objects API supports batch endpoints (up to 100 records per call).
  - The Search API has its own limit (about 5 requests per second, 200 results per page, 10k-result cap).
  - Associations use the v4 API.
  - UI extensions (React) on record pages run through projects.

### Gaps
- Search API rate limits and batch sizes were not verified this session.

---

## L. AI (Breeze)

### Takeaway
Breeze consists of:
- **Breeze Assistant** (formerly Copilot).
- **Agents**: Customer, Prospecting, Data, Content, Campaign, Nurture, Deal Progression, Revenue, Knowledge Base, and a Closing Agent named in the Revenue Hub announcement.
- **Agent Builder / Agent Hub.**

Usage is billed through HubSpot Credits, with outcome-based prices for the Customer and Prospecting agents.

### Cited Findings
**Fall 2026 Spotlight** — [Spotlight](https://www.hubspot.com/spotlight)
- Breeze Assistant gains connectors (Gong, G2, Asana), voice on mobile (beta), and scheduled prompts.
- Agent Hub is new.
- Revenue Agent is in public beta.
- Data Agent gains CRM research and live testing.

**Credit-consuming features**
- Customer Agent, Prospecting Agent, Data Agent, Data Studio syncs, and buyer intent. — [KB: Credits](https://knowledge.hubspot.com/account-management/understand-hubspot-credits-and-billing)

**AI features found elsewhere**
- AI-generated lead scores (Marketing Ent). — [KB: Lead scoring](https://knowledge.hubspot.com/scoring/understand-the-lead-scoring-tool)
- AI columns in datasets (Pro 25, Ent 50). — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- Revenue Hub AI: Breeze Assistant builds quotes from chat and prioritizes overdue invoices; a Closing Agent answers buyer questions. — [HubSpot news: Revenue Hub](https://www.hubspot.com/company-news/introducing-revenue-hub-quote-to-cash-finally-in-one-place)

### Gaps
- Not verified: the Breeze Intelligence enrichment credit rate, predictive deal insights, the email writer, call-summary tiers, and the per-action credit rate sheet.

---

## M. Revenue Hub (formerly Commerce Hub) and other features

### Takeaway
Revenue Hub (June 2026) unifies quotes, contracts, billing and payments, using HubSpot Payments or Stripe.

### Cited Findings
**Revenue Hub launch** — [HubSpot news (updated 2026-06-18)](https://www.hubspot.com/company-news/introducing-revenue-hub-quote-to-cash-finally-in-one-place)
- Interactive quotes that buyers can review, sign and pay.
- Contracts, upgrades, renewals and amendments flow into billing.
- Automated collection through HubSpot Payments or Stripe.
- Revenue Agent is in private beta.

**Fall 2026 additions** — [Spotlight](https://www.hubspot.com/spotlight)
- Direct contract management (public beta).
- Price books, billing portal, quote rules, and contract-based revenue reporting.
- Invoicing in Belgium and Germany (private beta).

**Limits** — [Technical limits](https://legal.hubspot.com/hubspot-product-and-services-catalog/technical-limits)
- 100 quotes per deal and 10,000 line items per deal.

**Multi-currency**
- Starter includes multi-currency, e-signatures, payments and meeting scheduling, per the FAQ. — [Pricing: CRM Ent page](https://www.hubspot.com/pricing/crm/enterprise?term=annual)

**Record restore**
- 90 days, as covered in section B. — [KB: Restore](https://knowledge.hubspot.com/records/restore-deleted-records)

**UI and workspaces**
- Redesigned CRM records are in private beta.
- Personalized navigation is in public beta.
- Cross-object filtering on index pages.
- HubSpot Work is in public beta.
- Source: [Spotlight](https://www.hubspot.com/spotlight)
- The sales workspace has separate guidance for accounts created after 2025-08-27. — [KB: Leads](https://knowledge.hubspot.com/prospecting/manage-leads-in-the-prospecting-workspace)

### Inferences
- Unverified, from prior knowledge:
  - The record page is a three-column layout: left sidebar with properties, center tabs (Overview / Activities), and a right sidebar with association cards. It is customizable per team in Pro+.
  - QuickBooks and Xero sync is claimed by third parties, not by the official announcement.

### Gaps
- Not verified: Revenue Hub tier matrix, subscriptions/recurring billing details, mobile offline, multi-language, the documents tool, partner management, and migration services pricing.
