# Odoo CRM (Community & Enterprise, v18/v19) — Feature Dossier for a Competing Multi-Tenant CRM

Research date: 2026-12-07. Evidence labels used throughout:
- **[SRC]** = verified by reading Odoo Community source on GitHub (branch 18.0 unless noted; 19.0 where noted).
- **[DOC]** = stated in official Odoo documentation / odoo.com pages.
- **[INF]** = inference or background knowledge NOT verified in this session (treat as unverified; listed so the report writer can decide).
- Source-code URLs: crm_lead.py https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py ; crm_team.py https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py ; crm_team_member.py https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team_member.py ; crm_security.xml https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml ; base_automation.py https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py

---

## Pricing, editions and hosting (Community vs Enterprise; One App Free / Standard / Custom; Online vs Odoo.sh vs on-premise)

### Takeaway
Odoo has three plans: One App Free (one app, unlimited users, Odoo Online only), Standard (all apps, Odoo Online only) and Custom (all apps plus Studio, multi-company, External API and "Agentic AI", on Online, Odoo.sh or on-premise). The odoo.com pricing page geolocated to Canada in this session, showing CAD 35.20/44.00 (Standard) and CAD 57.90/73.00 (Custom) per user per month. US prices could not be read directly. The external API (XML-RPC/JSON-RPC/JSON-2) is a Custom-plan-only feature, which matters for integration-heavy buyers.

### Cited Findings
- Plans on the pricing page: **One App Free** (CAD 0, "one app with unlimited users" on Odoo Online), **Standard** (all apps, Odoo Online only) and **Custom** (all apps, on Odoo Online, Odoo.sh or on-premise; "includes Studio, Agentic AI, multi-company, and External API"). Page fetched from a Canadian locale — [Odoo Pricing](https://www.odoo.com/pricing); [Odoo Pricing en_US (still rendered CAD)](https://www.odoo.com/en_US/pricing)
- Prices shown (CAD per user per month): Standard CAD 35.20 / CAD 44.00; Custom CAD 57.90 / CAD 73.00. Struck-through reference prices were CAD 55.00 (Standard) and CAD 91.90 (Custom). An asterisk says the discount applies "for 12 months, for the initial users ordered". The yearly vs monthly mapping is inferred because the extracted text was garbled — [Odoo Pricing](https://www.odoo.com/pricing)
- A "Light User" price of CAD 12.90 is listed, available via an Odoo advisor quote — [Odoo Pricing](https://www.odoo.com/pricing)
- One App Free rules: dependency apps come free; multi-company is allowed; Studio can be the one app; installing another app moves you to Standard; installing Studio or adding companies moves you to Custom. (Note: the page says multi-company is allowed on One App Free yet also says adding companies moves you to Custom; this is internally inconsistent as extracted) — [Odoo Pricing](https://www.odoo.com/pricing)
- Not included in any plan: implementation services, in-app purchase (IAP) credits (e.g. SMS, lead generation, AI bill scanning), and maintenance of custom code. Odoo.sh hosting is billed separately — [Odoo Pricing](https://www.odoo.com/pricing)
- USD prices from a search snippet of the official page: Standard **US$31.10/user/month billed annually, US$38.90 billed monthly**. Third-party sites cite promotional first-year rates (~US$24.90) and Custom at US$46.70/US$58.40. Toolradar claims Custom rose to US$76.20 on 2026-10-31, which is **unconfirmed and conflicting** — [Odoo pricing-plan (search snippet)](https://odoo.com/pricing-plan); [Toolradar](https://toolradar.com/tools/odoo/pricing); [G2](https://www.g2.com/products/odoo-odoo-erp/pricing)
- External API restriction: "Access to data via the external API is only available on _Custom_ Odoo pricing plans" — [Odoo 19 External JSON-2 API docs](https://www.odoo.com/documentation/19.0/developer/reference/external_api.html)
- Community vs Enterprise comparison page exists, but the per-row checkmarks could not be extracted. It lists CRM, Sales, Subscriptions, Sign, Documents/Spreadsheet, Helpdesk, Marketing Automation, Email/SMS/Social Marketing, Events, Surveys, Live Chat, Appointments, Studio, Knowledge, Mobile and "Version Upgrades" — [Odoo Editions](https://www.odoo.com/page/editions)
- WhatsApp is explicitly Enterprise-only: "WhatsApp is an Odoo Enterprise-only application that does not work in Odoo Community edition" — [Odoo 19 WhatsApp docs](https://www.odoo.com/documentation/19.0/applications/productivity/whatsapp.html)

### Inferences
- [INF] Odoo licensing: Community is LGPL-3 (e.g. the crm_iap_enrich manifest declares `license: LGPL-3`, [SRC](https://raw.githubusercontent.com/odoo/odoo/19.0/addons/crm_iap_enrich/__manifest__.py)). Enterprise modules live in the private odoo/enterprise repo under the OEEL license. Commonly Enterprise-only: Studio, Helpdesk, Marketing Automation, Social Marketing, Sign, Documents, Subscriptions, Appointments, Knowledge, VoIP/Phone, WhatsApp, Spreadsheet dashboards, Planning, and the mobile-optimised/enterprise web client. Only WhatsApp was explicitly verified here.
- [INF] Competitive implication: a "free unlimited users for one app" tier undercuts per-seat CRMs. Because the API is Custom-only, integration-heavy SMB buyers are pushed to the higher tier.

### Gaps
- Exact current USD/EUR list prices and the yearly/monthly mapping could not be confirmed from the official page (geo-redirected to CAD; garbled text). Toolradar's claimed late-2026 Custom increase is unverified.
- Per-feature Community/Enterprise checkmarks from the editions page were not extractable.

---

## A. Leads: lead/opportunity toggle, creation, assignment, scoring, enrichment, mining, duplicates, conversion, lost reasons

### Takeaway
Leads and opportunities are the same model (`crm.lead`) told apart by `type` ('lead'/'opportunity'). The lead stage is optional and hidden behind the group `crm.group_use_lead`. Assignment uses a weighted-random team allocation plus a per-member daily quota (capacity/30). Lead scoring is a per-team naive Bayes model built from won/lost frequency tables. All of this is in the open-source **Community** `crm` module.

### Cited Findings
**Data model / toggle**
- `type` is a required, tracked Selection ('lead'/'opportunity'). Its default depends on whether the user has `crm.group_use_lead` [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- `crm.group_use_lead` ("Show Lead Menu") and `crm.group_use_recurring_revenues` ("Show Recurring Revenues Menu") are hidden groups toggled by settings [SRC] — [crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml)

**Creation channels**
- Mail gateway: `message_new` builds a lead from an inbound email. `name` comes from the subject (or "No Subject"), `email_from` from the sender, `partner_id` from `author_id`, and `priority` only if valid. It sets `default_user_id=False` so leads are not auto-assigned to the gateway user [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- Odoo 19 adds business-card scanning to create leads, and a Livechat AI agent that can generate leads. Leads from external sources are "automatically assigned to the sales team leader" [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)
- [INF] Other channels: website forms (`website_crm`), import (CSV/XLSX via base_import), the external API (Custom plan only), and Live Chat `/lead` command. These were not verified this session.

**Rule-based assignment (Community, `crm` module)**
- Config: enable "Rule-Based Assignment" in CRM settings; run **Manually** or **Repeatedly** ("Repeat every" Minutes to Weeks). Teams and members each have an editable **domain**. A "Skip auto assignment" checkbox exists on team and member; assigned leads are "automatically converted into an opportunity" [DOC] — [Odoo 19 lead scoring & assignment docs](https://www.odoo.com/documentation/19.0/applications/sales/crm/track_leads/lead_scoring.html)
- Entry points: cron `_cron_assign_leads(force_quota=False, creation_delta_days=7)` and manual button `action_assign_leads()`, which uses `force_quota=True, creation_delta_days=0`. Both call `_action_assign_leads`, restricted to `sales_team.group_sale_manager` or admin [SRC] — [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)
- Stage 1, `_allocate_leads` (to teams): a candidate lead matches the team `assignment_domain`, has no team and no user, is not in a won stage, was created before now minus `crm.assignment.delay` hours (default 0), and is newer than `creation_delta_days` if that is > 0. Teams are picked per lead with **`random.choices(population, weights=assignment_max)`**. Commits happen every `crm.assignment.commit.bundle` (default 100). `crm.assignment.bundle` is deprecated [SRC] — [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)
- Dedup during allocation (`_allocate_leads_deduplicate`): duplicates are found by email via `_get_lead_duplicates`, merged via `_merge_opportunity(user_id=False, team_id=False, auto_unlink=False, max_length=0)`, and the merged tails are deleted [SRC] — [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)
- Stage 2, `_assign_and_convert_leads` (to members): members with opt-out or zero quota are skipped and the rest sorted by quota with random tie-break. Leads are iterated **sorted by `-probability`**. Each lead goes to the first member whose `assignment_domain` matches and is converted via `convert_opportunity(partner, user_ids=[member])`. The member's quota is decremented and the member requeued to the end (round-robin) [SRC] — [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)
- Member capacity: `assignment_max = fields.Integer('Average Leads Capacity (on 30 days)', default=30)`. Daily quota = `float_round(assignment_max / 30.0, 0, 'HALF-UP')` minus `lead_day_count` (leads with `date_open` in the last 24h), unless `force_quota`. `lead_month_count` counts the same over the last 30 days. The team `assignment_max` is the sum of member capacities [SRC] — [crm_team_member.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team_member.py); [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)
- `assignment_auto_enabled` is true when cron `crm.ir_cron_crm_lead_assign` is active and config param `crm.lead.auto.assignment` is set [SRC] — [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)
- Odoo 19 adds "priority filters (e.g., languages)" so rule-based assignment can favour matching leads [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)

**Predictive Lead Scoring (PLS) — naive Bayes (Community)**
- Docs: "Predictive lead scoring is always active in Odoo CRM." Stage and Team are always used. Optional variables are State, Country, Phone Quality, Email Quality, Source, Language and Tags. Admins set a start date ("Consider leads created as of the"). A manual probability edit stops auto-updates for that record, and the AI value can be restored. Probability "cannot be manually set to 100%" [DOC] — [Odoo 19 lead scoring docs](https://www.odoo.com/documentation/19.0/applications/sales/crm/track_leads/lead_scoring.html)
- Storage: model `crm.lead.scoring.frequency` with fields `variable`, `value`, `won_count`, `lost_count`, `team_id`. Config params `crm.pls_start_date` and `crm.pls_fields` (comma-separated) are filtered by `_pls_get_safe_fields`. The fields used are `["stage_id","team_id"] + safe fields`, with tags handled as `tag_id` [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- Formula: a per-team prior times the product of P(value|won) vs P(value|lost) per field gives `probability = s_won / (s_won + s_lost)`, clamped with `min(max(round(100*p, 2), 0.01), 99.99)`. Fields with zero won/lost totals are skipped. **Tag values with fewer than 50 observations are ignored.** Leads without a team (or a team absent from the table) use an aggregate bucket. A won stage gives 100 [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- Smoothing: new frequency rows start at `count + 0.1`, and decrements floor at 0.1 (Laplace-like). Stage counting: a won lead increments **all** stages; a lost lead increments only stages with `sequence <=` its current stage [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- Updating: live increments happen on won/lost/restore via `_handle_won_lost` and `_pls_increment_frequencies`. The cron `_cron_update_automated_probabilities` truncates and rebuilds the frequency table, then rescores open leads (`0 < probability < 100`, created on or after the start date). It works in batches of `PLS_COMPUTE_BATCH_STEP = 50000` and writes in chunks of `PLS_UPDATE_BATCH_STEP = 5000`, committed per chunk. `probability` is overwritten only if it still equals `automated_probability` (`is_automated_probability`) or is null [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- Odoo 19: "Get AI-powered insights on the probability of winning your leads", described in the Spanish launch post as a probability calculator showing what boosts the chances [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes); [Odoo blog "Meet Odoo 19"](https://www.odoo.com/es/blog/viaje-5/meet-odoo-19-1851)

**Lead Mining / Lead Generation (IAP)**
- "Generate Leads" can produce Companies only, or Companies and Contacts. Filters are country/state, industry, company size (employee range) and contact role/seniority. Leads get a team, salesperson and default tags. "each generated lead costs one credit", plus "one additional credit … for each contact". Lead-generation credits cannot be used for other IAP services. Enterprise users get free trial credits [DOC] — [Odoo 19 Lead Mining docs](https://www.odoo.com/documentation/19.0/applications/sales/crm/acquire_leads/lead_mining.html)
- Lead Enrichment module `crm_iap_enrich` ("Enrich Leads/Opportunities using email address domain", depends `iap_crm, iap_mail`, `auto_install: True`, LGPL-3) still exists in 19.0 Community source [SRC] — [crm_iap_enrich manifest 19.0](https://raw.githubusercontent.com/odoo/odoo/19.0/addons/crm_iap_enrich/__manifest__.py)

**Duplicates & merge**
- `_compute_potential_lead_duplicates` fills `duplicate_lead_ids/count` using email-domain match, same commercial entity, or exact `phone_sanitized`, and returns empty if more than `SEARCH_RESULT_LIMIT = 21` hits. `_get_lead_duplicates(partner, email, include_lost)` searches `email_normalized`/`partner_id` [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- Merge: `merge_opportunity` calls `_merge_opportunity`, which allows max 5 records unless superuser. The head is chosen by `_sort_by_confidence_level`. `_merge_dependences` moves messages, attachments and calendar events, and `_merge_followers` moves followers who posted in the last 30 days. Tails are unlinked when `auto_unlink` is set [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)

**Conversion & customer creation**
- `_handle_partner_assignment(force_partner_id, create_missing)`. `_create_customer` creates a company partner from `partner_name`, then a child contact from `contact_name`/email name; otherwise a partner from the lead name [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)

**Won / lost**
- `action_set_won`: unarchive, move to a won stage, `probability=100`. `action_set_lost(**vals)`: `action_archive()` then write `lost_reason_id` etc. Archiving via `toggle_active` sets `probability=0, automated_probability=0`; restoring clears `lost_reason_id`. `date_closed` is set when probability >= 100 or archived [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)

### Inferences
- Design lessons for a competitor: (1) one table for lead and opportunity with a `type` flag keeps conversion cheap; (2) "lost = archived" (soft-delete `active=False`) plus a reason; (3) assignment is weighted-random to teams then round-robin by daily quota to members, with no skills/availability routing beyond domain filters, so a competitor could differentiate with working-hours/availability-aware routing; (4) PLS is transparent, per-tenant naive Bayes that needs no ML infrastructure and is easy to replicate per tenant.
- The 30-day capacity is converted to a daily quota with HALF-UP rounding, so a member with capacity < 15 gets a daily quota of 0 and effectively receives no auto-assigned leads unless forced. This follows from the formula and is an edge-case weakness.

### Gaps
- `/lead` live-chat command, website form → lead mapping and the import UI were not verified from source this session.
- Exact IAP credit pricing (currency per credit pack) was not retrieved.
- The Odoo 19 "assignment priority filter" implementation (field names) was not verified in 19.0 source.

---

## B. Contacts / accounts (res.partner)

### Takeaway
Odoo has no separate Account and Contact objects. Both are `res.partner` records, with `is_company` and a `parent_id` hierarchy. `commercial_partner_id` is used for dedup and billing roll-up (the CRM duplicate logic uses the "same commercial entity").

### Cited Findings
- CRM duplicate detection relies on the partner's commercial entity, and `_create_customer` creates a company partner and then a child contact linked to it [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- Odoo 19: "Link a new contact to a company from the lead creation Kanban card" [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)
- Contacts configuration menu is restricted to `sales_team.group_sale_manager` (menu override in crm_security.xml) [SRC] — [crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml)

### Inferences
- [INF] `res.partner` (in `base`) has `is_company`, `parent_id`/`child_ids`, `type` (contact/invoice/delivery/other), `category_id` tags (`res.partner.category`), `industry_id`, `commercial_partner_id`, and inherits `mail.thread` for the chatter timeline. Custom fields are added via Studio (Enterprise/Custom plan) or Python modules. Segmentation is done through saved filters/domains and mailing lists. Not verified from source in this session.

### Gaps
- res.partner field list was not fetched from source this session.

---

## C. Pipeline: stages, Kanban, probability, revenue, forecast, recurring revenue, stage history

### Takeaway
Stages (`crm.stage`) can be team-specific. Revenue fields include `expected_revenue`, computed `prorated_revenue` (= expected × probability) and optional recurring revenue with plans. Stage changes are tracked through mail tracking, and a won stage is flagged on the stage.

### Cited Findings
- `prorated_revenue = round(expected_revenue * probability / 100, 2)`. `recurring_revenue_monthly = recurring_revenue / recurring_plan.number_of_months` (default 1). `date_deadline` is the expected closing. `date_closed` is read-only and auto-set. `date_last_stage_update`, `day_open` and `day_close` are stored computed fields. `stage_id` and `probability` are tracked; `priority` is an indexed selection [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- Won stage resolution uses `_stage_find` with a won-stage domain. Leads in won stages are excluded from auto-assignment [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py); [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)
- Recurring revenue is a settings-gated group (`group_use_recurring_revenues`) [SRC] — [crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml)

### Inferences
- [INF] `crm.stage` has `team_id` (empty = shared across teams), `sequence`, `is_won`, `fold` and `requirements`. Kanban drag-and-drop writes `stage_id`, and `mail.thread` tracking records old/new values in `mail.tracking.value`, which is the stage history and audit trail. The Forecast view (Kanban/graph grouped by `date_deadline` month) and products/quotations come from the Sales app (`sale_crm`), with "New Quotation" on the opportunity. Not verified this session.

### Gaps
- `crm.stage` model fields and the forecast action were not fetched from source.

---

## D. Activities, calendar, appointments

### Takeaway
Activities are `mail.activity` records (generic, any model) typed by `mail.activity.type`, which supports chaining ("suggest/trigger next activity"). Activity **plans** (`mail.activity.plan`) bundle sequences, and CRM managers manage lead plans.

### Cited Findings
- Record rules let `sales_team.group_sale_manager` manage `mail.activity.plan` records with `res_model = 'crm.lead'` and their `mail.activity.plan.template` lines [SRC] — [crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml)
- `crm.activity.report` (activity analysis) has personal/all/multi-company record rules mirroring leads [SRC] — [crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml)
- Merging leads moves calendar events to the head lead [SRC] — [crm_lead.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_lead.py)
- Odoo 19: WhatsApp reminders for Calendar events [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)

### Inferences
- [INF] `mail.activity.type` fields: `delay_count/unit`, `chaining_type` (suggest/trigger), `triggered_next_type_id`, `category` (e.g. meeting, phonecall, upload). The Calendar app (Community) offers Google/Outlook two-way sync (`google_calendar`, `microsoft_calendar` modules). The Appointments app (booking links) is Enterprise. Recurrence lives on calendar events, not activities. Not verified this session.

### Gaps
- Activity chaining fields and calendar sync specifics were not verified from source/docs.

---

## E. Communication: email, WhatsApp, SMS, VoIP, live chat, social

### Takeaway
Email in/out uses the mail gateway and aliases (Community). WhatsApp is Enterprise-only, built on Meta's WhatsApp Business Platform with webhooks and Meta-approved templates. VoIP, renamed "Phone" in v19, is WebRTC plus SIP-over-WebSocket with verified providers Axivox, DIDWW and OnSIP. Live chat can host an AI agent in v19.

### Cited Findings
- WhatsApp: Enterprise-only; uses a WhatsApp Business Platform account, not personal or WhatsApp Business App accounts. Setup needs App ID, Phone Number ID, WABA Account ID, a permanent system-user access token and the app secret. Odoo generates a Callback URL and Webhook Verify Token entered in Meta, and the callback "must be publicly accessible". Webhook fields include messages and template status. Templates are categorised Marketing/Utility/Authentication, with Quick Reply / Visit Website / Call Number buttons and {{n}} variables mapped to Odoo fields; Meta must approve each one. A customer reply within 15 days of a template opens a Discuss chat [DOC] — [Odoo 19 WhatsApp docs](https://www.odoo.com/documentation/19.0/applications/productivity/whatsapp.html)
- VoIP renamed **Odoo Phone** in 19.0. Verified providers are Axivox, DIDWW and OnSIP; other providers must offer a SIP server over WebSocket and support WebRTC. Axivox setup uses `wss://pabx.axivox.com:3443` and per-user SIP credentials [DOC] — [Odoo 19 Phone docs](https://www.odoo.com/documentation/19.0/applications/productivity/phone.html); [Odoo 18 Axivox config](https://www.odoo.com/documentation/18.0/applications/productivity/voip/axivox/axivox_config.html)
- Odoo 19 Phone: call form shows linked records plus transcripts/recordings "when available" [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)
- Odoo 19 AI in mail: "Draft with Odoo AI", chatter summarisation, AI prompts inside email templates (single/bulk) [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)
- Live chat: "Connect an AI Agent to your livechat"; the agent can generate leads [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)

### Inferences
- [INF] Email aliases (`mail.alias`) per sales team route inbound mail to `crm.lead.message_new` (verified handler above). Outgoing goes via `ir.mail_server`. SMS uses IAP credits (`sms` module, Community). The Social Marketing app (Facebook/Instagram/LinkedIn/X/YouTube posting) is Enterprise. There is no verified native Facebook Lead Ads → CRM connector; third-party App Store modules fill this gap. The edition of the VoIP/Phone module (Enterprise) is not explicitly confirmed above.

### Gaps
- Meta per-conversation pricing and the 24-hour window are not covered in Odoo docs.
- Native Facebook Lead Ads support was not verified (believed absent).
- SMS credit pricing was not retrieved.

---

## F. Automation: base_automation, server actions, cron, failures

### Takeaway
Automation Rules (`base.automation`, Community module `base_automation`) attach one or more server actions (`ir.actions.server`) to 18 trigger types, including an incoming-webhook trigger. Time-based rules run from a single cron whose interval adapts to the smallest configured delay. Per-record failures are logged and skipped, not retried.

### Cited Findings
- Triggers (value: label): `on_stage_set`, `on_user_set`, `on_tag_set`, `on_state_set`, `on_priority_set`, `on_archive`, `on_unarchive`, `on_create_or_write` ("On save"), `on_create`/`on_write` (deprecated), `on_unlink`, `on_change` (UI onchange), `on_time` ("Based on date field"), `on_time_created`, `on_time_updated`, `on_message_received`, `on_message_sent`, `on_webhook` [SRC] — [base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py)
- Conditions: `filter_pre_domain` (before-update, not checked on create), `filter_domain` ("Apply on"), and `trigger_field_ids` (empty = all fields). Actions: `action_server_ids`, which must share the rule's model [SRC] — [base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py)
- Time-based: `trg_date_id` (a date/datetime field), `trg_date_range` (may be negative) with units minutes/hour/day/month, and optional `trg_date_calendar_id` for working days. The scheduler `_check()` processes records where `last_run <= record_dt + delta < now`, then writes `last_run=now` [SRC] — [base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py)
- Cron interval: `min(max(1, delay // 10), 4 * 60) if delay else 4 * 60` minutes, i.e. a tenth of the smallest delay, clamped to 1–240 minutes (default 4h). The cron `base_automation.ir_cron_data_base_automation_check` is only active when time rules exist. The UI warns that a rule "can be triggered up to %d minutes after its schedule" [SRC] — [base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py)
- Failure handling: each record's `_process` is wrapped in `try/except Exception` and logged via `_logger.error(traceback)`, and the loop continues with no retry queue. The cursor commits after each rule when run automatically. `_process` adds a postmortem for internal users and re-raises in synchronous triggers [SRC] — [base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py)
- Incoming webhook: URL `<base_url>/web/hook/<webhook_uuid>` (UUID can be rotated). The payload is JSON body or query-string fallback. `record_getter` is a safe_eval Python expression, default `model.env[payload.get('_model')].browse(int(payload.get('_id')))`; a missing record raises ValidationError. Optional `log_webhook_calls` writes to `ir.logging` (INFO/ERROR), viewable from the rule [SRC] — [base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py)
- Odoo 19: server actions can "use AI to update fields", and AI can read file contents when running server actions [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)

### Inferences
- [INF] Server action types (`ir.actions.server.state`) include update record, create record, create activity, send email, send SMS, send WhatsApp (Enterprise), add/remove followers, execute Python code, multi-action, and send webhook notification (outgoing POST). These were not verified from `ir_actions.py` this session.
- Competitive gap: failures are only in server logs (except webhook logging), with no per-run history UI, no retry or dead-letter, and polling-cron granularity of 1–240 minutes. A competitor can differentiate with an execution log, retries and event-driven scheduling.
- [INF] Marketing Automation (Enterprise) provides workflow trees with time-delayed activities; Studio approvals (Enterprise) add approval rules on buttons.

### Gaps
- Outgoing webhook server-action specifics (retries, payload shape) were not verified.

---

## G. Marketing (Email/SMS Marketing, Marketing Automation, Events, Surveys, UTM)

### Takeaway
Marketing is split across separate apps. Email Marketing, SMS Marketing, Events, Surveys and UTM are Community apps [INF]. Marketing Automation and Social Marketing are Enterprise [INF/third-party evidence]. Lead source attribution uses UTM fields, and "Source" is one of the scoring variables.

### Cited Findings
- "Source" is an optional predictive-scoring variable [DOC] — [Odoo 19 lead scoring docs](https://www.odoo.com/documentation/19.0/applications/sales/crm/track_leads/lead_scoring.html)
- Third-party App Store listings describe Marketing Automation as Enterprise-only and sell Community replacements (weak evidence) — [gb_marketing_automation (App Store)](https://apps.odoo.com/apps/modules/19.0/gb_marketing_automation)
- Odoo 19 email templates support AI prompts for bulk sends [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)

### Inferences
- [INF] `utm.mixin` adds `campaign_id`, `source_id` and `medium_id` to `crm.lead`. Website forms and landing pages come via the Website app.

### Gaps
- Marketing Automation internals and edition placement were not verified from official sources.

---

## H. Support (Helpdesk)

### Takeaway
Helpdesk is a separate app (believed Enterprise-only) with SLA policies by team, priority, tags, customer and service. Deadlines are computed in working hours with excluded stages. Odoo 19 adds tag-based ticket assignment.

### Cited Findings
- SLA policy: required team; priority (stars); tags; customers; services (with Timesheets). "Reach Stage" target, "Excluding Stages", working hours (default company calendar), and a deadline from ticket creation. Status is ongoing/success (green)/failed (red), and with multiple SLAs the earliest deadline is shown. The SLA Status Analysis report has pivot/graph/cohort views [DOC] — [Odoo 19 Helpdesk SLA docs](https://www.odoo.com/documentation/19.0/applications/services/helpdesk/overview/sla.html)
- Odoo 19: "Assign tickets based on their tags"; Knowledge gains article templates and portal/public search [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)
- Third-party listings state Community has no built-in Helpdesk (weak evidence) — [merkago_helpdesk (App Store)](https://apps.odoo.com/apps/modules/19.0/merkago_helpdesk)

### Inferences
- [INF] Helpdesk features: per-team email alias, customer portal, ratings (`rating` mixin), round-robin/balanced assignment, Knowledge (Enterprise).

### Gaps
- Helpdesk edition status was not stated on the SLA docs page.

---

## I. Reporting

### Takeaway
Reporting is generic, built from the framework's view types (pivot, graph, cohort, list) on any model, plus a dedicated `crm.activity.report`. Spreadsheet and Dashboards are Enterprise [INF]. Odoo 19 lets users create dashboards by inserting data into a blank dashboard.

### Cited Findings
- `crm.activity.report` model exists with personal/all-leads record rules [SRC] — [crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml)
- Odoo 19 Dashboards: "Create new dashboards by inserting data into a blank dashboard directly" [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)
- Helpdesk reports use pivot (default), graph (bar/line/pie, stacked) and cohort views, the same pattern as CRM [DOC] — [Odoo 19 Helpdesk SLA docs](https://www.odoo.com/documentation/19.0/applications/services/helpdesk/overview/sla.html)

### Inferences
- [INF] CRM Reporting menus: Pipeline analysis, Leads analysis, Activities analysis, Forecast. The cohort view and spreadsheet "Insert in spreadsheet" are Enterprise web-client features.

### Gaps
- The CRM reporting menu list was not verified in v19 docs.

---

## J. Permissions, multi-company, audit

### Takeaway
Permissions combine group-based ACLs (`ir.model.access`) with domain-based record rules (`ir.rule`). Sales has three tiers: "User: Own Documents Only", "User: All Documents" and "Administrator". A global multi-company rule applies on top. The audit trail is field-level tracking in the chatter, not a full audit log.

### Cited Findings
- `crm.lead` rules: **Personal Leads** `['|',('user_id','=',user.id),('user_id','=',False)]` for `sales_team.group_sale_salesman`. **All Leads** `[(1,'=',1)]` for `sales_team.group_sale_salesman_all_leads`. Global **multi-company** `[('company_id','in', company_ids + [False])]` (no group, so it applies to everyone). The same three rules exist on `crm.activity.report` [SRC] — [crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml)
- Note: "Own documents" users can also see **unassigned** leads (`user_id = False`). Group rules are OR-ed, so All-Leads users see everything within their allowed companies [SRC + framework INF] — [crm_security.xml](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/security/crm_security.xml)
- Auto-assignment actions are restricted to Sales Managers/admins [SRC] — [crm_team.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/crm/models/crm_team.py)
- Multi-company requires the Custom plan (Odoo Online) [DOC] — [Odoo Pricing](https://www.odoo.com/pricing)

### Inferences
- [INF] Field-level `groups=` attributes restrict fields. `mail.tracking.value` stores old/new values for `tracking=True` fields, shown in the chatter. A full read/write audit log is not native (OCA `auditlog` module fills this). Login supports 2FA (TOTP) and API keys, and sessions are cookie-based. Not verified this session.
- Multi-tenant lesson: Odoo's "multi-company" is soft row-level separation within one database; real tenant isolation in Odoo is one database per customer (dbfilter / `X-Odoo-Database` header, see K).

### Gaps
- Audit-log availability in Enterprise (if any) was not verified.

---

## K. Extensibility: Studio, modules, ORM, external API, webhooks

### Takeaway
Odoo 19 introduces the **JSON-2 API** (`POST /json/2/<model>/<method>`, bearer API key, one transaction per call). Legacy XML-RPC/JSON-RPC are scheduled for removal in Odoo 22 (fall 2028) / Online 21.1 (winter 2027). The external API is Custom-plan only. Incoming webhooks come via automation rules.

### Cited Findings
- JSON-2: `POST /json/2/<model>/<method>` with a JSON body (`ids`, `context`, named params only, no positional args). Headers `Authorization: bearer <API key>`, `Content-Type`, optional `X-Odoo-Database` for multi-DB servers. Success is 200 + JSON; errors are 4xx/5xx with an error object (`name, message, arguments, context, debug`). "All calls to the JSON-2 endpoint run in their own SQL transaction", so there is no multi-call transaction. Keys can be generated manually or programmatically (rotation/revocation guidance exists) [DOC] — [Odoo 19 External JSON-2 API](https://www.odoo.com/documentation/19.0/developer/reference/external_api.html)
- `/xmlrpc`, `/xmlrpc/2`, `/jsonrpc` "are scheduled for removal in Odoo 22 (fall 2028) / Odoo Online 21.1 (winter 2027)" [DOC] — [Odoo 19 External JSON-2 API](https://www.odoo.com/documentation/19.0/developer/reference/external_api.html)
- Incoming webhook rules at `/web/hook/<uuid>` with a configurable record getter [SRC] — [base_automation.py](https://raw.githubusercontent.com/odoo/odoo/18.0/addons/base_automation/models/base_automation.py)
- Studio is included only in Custom (or as the single One-App-Free app, which then forces Custom when combined) [DOC] — [Odoo Pricing](https://www.odoo.com/pricing)

### Inferences
- [INF] Python modules (manifest + models via ORM `_inherit`, XML views, security CSV) are the main extension path, which is not possible on Odoo Online (needs Odoo.sh or on-prem). Studio creates `x_studio_*` fields/models, views, automations and approval rules. apps.odoo.com is the marketplace and OCA hosts community modules.

### Gaps
- Studio capabilities in v19 were not fetched from docs.

---

## L. AI features (v18/v19)

### Takeaway
Odoo 19 (Sept 2025) made AI a platform feature. It includes AI agents (RAG over documents, Knowledge, websites and PDFs, able to act in the database), AI fields, AI in server actions, natural-language search to domains, chatter/email drafting, and live-chat AI agents that create leads. Providers are ChatGPT 5.0 and bring-your-own Gemini. "Agentic AI" is listed as a Custom-plan inclusion. Classical predictive lead scoring (naive Bayes) remains in Community.

### Cited Findings
- Odoo 19 AI items: agents that "learn from your documents and perform actions"; internal users query their records via chat; "Ask AI" top-bar button; AI fields; "Ask AI" search converts natural language to an Odoo domain; "Draft with Odoo AI" and chatter summary; AI prompts in email templates; AI in server actions; AI reads file contents for fields/actions; sources include documents, Knowledge, website links and PDFs; Livechat AI agent can generate leads; voice transcription and summary; "use your own Gemini account" and "ChatGPT 5.0 is now available"; AI web search for fields/actions; Documents sorting by AI prompts [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)
- CRM-specific: "AI-powered insights on the probability of winning your leads"; business card scanning to leads [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)
- "Agentic AI" is listed as included with the Custom plan [DOC] — [Odoo Pricing](https://www.odoo.com/pricing)
- Point releases 19.2 (Mar 2026), 19.3 (May 2026) and 19.4 (Jul 2026) exist for Odoo Online (SaaS) [DOC] — [Odoo 19.4 release notes](https://www.odoo.com/odoo-19-4-release-notes); [Odoo 19.2 release notes](https://www.odoo.com/odoo-19-2-release-notes)

### Inferences
- [INF] AI features are likely Enterprise-only and partly IAP/credit-metered. Only the Custom-plan "Agentic AI" line is confirmed.

### Gaps
- Content of the 19.2–19.4 release notes (AI/CRM changes) was not read.
- AI pricing/credit model was not verified.

---

## M. Other: Sales, Accounting, Subscriptions, Sign, Documents, portal, multi-currency/language, mobile, import, backup, security

### Takeaway
Odoo's edge over standalone CRMs is the integrated suite. Quotations and products come from Sales, invoices from Accounting, recurring billing from Subscriptions, e-signature from Sign, and so on. All are separate apps priced within the same per-user plan. Hosting is Odoo Online (SaaS, Standard/Custom), Odoo.sh (PaaS, Custom plus a separate hosting fee) or on-premise (Custom).

### Cited Findings
- Hosting options by plan and "unlimited support, hosting, and maintenance", with upgrades included at no extra fee [DOC] — [Odoo Pricing](https://www.odoo.com/pricing)
- WhatsApp integrates with Sales quotations, POS receipts and Events tickets [DOC] — [Odoo 19 WhatsApp docs](https://www.odoo.com/documentation/19.0/applications/productivity/whatsapp.html)
- Sales 19: commission adjustment and forecast [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)
- Mobile "Android and iOS" appears in the editions comparison [DOC] — [Odoo Editions](https://www.odoo.com/page/editions)

### Inferences
- [INF] Multi-currency (`res.currency` with company currency on revenue fields, which the verified `expected_revenue` monetary field implies) and multi-language (`lang` on partner/lead; Language is a scoring variable [DOC]) are native. Backups: Odoo Online makes daily backups; Odoo.sh provides backups and staging branches. GDPR data-processing terms and EU/US hosting regions exist. None of these were verified this session.

### Gaps
- Backup frequency/retention, hosting regions and GDPR/DPA terms were not verified.
- Mobile offline capability was not verified.

---

## UI/UX conventions

### Takeaway
Every Odoo app reuses the same view framework: Kanban, list, form with chatter, activity, pivot, graph, calendar, cohort and map. The top bar has the app switcher, menus, search with facets/filters/group-by, and (v19) an "Ask AI" button. CRM's pipeline is a Kanban grouped by `stage_id`.

### Cited Findings
- Pivot/graph/cohort views confirmed in reporting docs [DOC] — [Odoo 19 Helpdesk SLA docs](https://www.odoo.com/documentation/19.0/applications/services/helpdesk/overview/sla.html)
- "Ask AI for help using a button in the top bar"; Kanban quick-create can link contact to company (v19) [DOC] — [Odoo 19 release notes](https://odoo.com/odoo-19-release-notes)

### Inferences
- [INF] Cohort and map views and the Spreadsheet integration are Enterprise web-client features. The activity view (a matrix of records × activity types) and chatter (messages, notes, activities, followers and tracked-field changes) are Community.

### Gaps
- View-type edition split was not verified.

---

## Summary of verification status (for the report writer)
- Strongly verified from Community source: lead/opportunity model; auto-assignment algorithm (weighted random to teams, quota round-robin to members, probability-sorted); member capacity formula; PLS naive Bayes math, smoothing, stage counting, cron batching; duplicate criteria and merge rules; won/lost mechanics; CRM record rules; base_automation trigger list, time-trigger cron interval formula, failure logging, incoming webhook mechanics; crm_iap_enrich still in 19.0.
- Verified from official docs: pricing structure (in CAD), Custom-only external API, JSON-2 API and XML/JSON-RPC removal timeline, WhatsApp setup (Enterprise-only), Phone/VoIP providers, lead mining credit costs, SLA mechanics, Odoo 19 AI/CRM feature list.
- Unverified / inference: exact USD prices, most Enterprise-only assignments (Studio, Helpdesk, Marketing Automation, Social, Sign, Documents, Appointments, Knowledge, Spreadsheet, VoIP), server-action type list, mail.activity chaining fields, Calendar sync, backups/GDPR, audit logging, Facebook Lead Ads (believed not native).
