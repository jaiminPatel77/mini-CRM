# Freshsales (Freshworks CRM / Freshsales Suite) — Feature Dossier (researched Dec 2026)

Method note: these notes come from official Freshworks sources: freshworks.com pricing and feature pages, the crmsupport.freshworks.com knowledge base (KB), developers.freshworks.com, and trust.freshworks.com. Many KB articles are 2–3 years old, and the search tooling flagged several as about 900–1,000 days old. Where sources conflict, both are listed. "Verified" means stated on an official page. "Inferred" means my reasoning. Plan legend: F=Free, G=Growth, P=Pro, E=Enterprise.

## Pricing and packaging (USD, annual billing)

### Takeaway
As of late 2026, freshworks.com/crm/pricing lists only Growth ($9), Pro ($39) and Enterprise ($59) per user per month, billed annually. The Freshsales Suite pricing page shows the same three prices and features, plus 500 marketing contacts on every plan. Freddy AI Agent (customer-facing bots) is a paid add-on at $49 per 100 sessions. A Copilot add-on price specific to Freshsales was not found.

### Cited Findings
- Freshsales plans: Growth $9/user/mo, Pro $39/user/mo, Enterprise $59/user/mo, all billed annually. Annual billing saves 20% versus monthly. The page text does not show the monthly prices. 14-day free trial. — [Freshsales pricing](https://www.freshworks.com/crm/pricing/)
- What each plan adds:
  - Growth: Kanban view, contact lifecycle stages, chat/email/phone, email templates, custom fields, basic workflows.
  - Pro: contact scoring, deal insights, custom sales activities, territory management, sales sequences.
  - Enterprise: forecasting insights, field-level permissions, custom modules, sandbox, audit logs.
  - Source: [Freshsales pricing](https://www.freshworks.com/crm/pricing/)
- Add-ons on every plan: Branded documents $19/user/mo; Freddy AI Agent $49 per 100 sessions. Each account gets 500 free AI-agent sessions once. A session is one unique end-user's bot interactions over one day (up to 24h) on chat. Only customer-facing bots consume sessions; agent-facing AI does not. Purchased sessions expire with the payment cycle. — [Freshsales pricing](https://www.freshworks.com/crm/pricing/); [Suite pricing](https://www.freshworks.com/crm/suite/pricing/)
- Freshsales Suite: Growth $9, Pro $39, Enterprise $59 per user per month (annual), each with 500 marketing contacts. Add-ons:
  - Marketing Contacts: from $100 per 5,000 contacts/mo
  - Conversion Rate Optimization: from $219 per 10,000 MUV/mo
  - Freddy AI Agent: $49 per 100 sessions
  - Branded documents: $19/user/mo
  - Source: [Suite pricing](https://www.freshworks.com/crm/suite/pricing/)
- A search snippet of the pricing page says Pro bundles "Sales Emails by Freddy AI" and "Deal Insights by Freddy AI". — [pricing (search snippet)](https://www.freshworks.com/crm/pricing/)
- Freddy Copilot add-on at USD 29/agent/mo (annual) or 35 (monthly). The KB note says this applies to Freshdesk Omni, Freshchat, Freshdesk and Freshdesk Omnichannel, not Freshsales. — [KB: Freddy AI features & pricing (Jul 2025)](https://crmsupport.freshworks.com/support/solutions/articles/50000009124-understanding-freddy-ai-features-and-pricing)

### Inferences
- Both pricing pages show identical prices and features. This suggests Freshworks has merged Freshsales and the Suite into one SKU, with marketing sold as a contacts-based add-on. This is inferred, not stated.
- The Free plan is not on the current pricing page, although the suite page's meta description mentions one. The KB downgrade article still lists Free-tier limits, so Free may be legacy or limited.

### Gaps
- Monthly-billing prices (not in the fetched text).
- Any current Freshsales-specific Copilot per-user price.
- Phone-credit rates for Freshsales.

## A. Leads / contacts

### Takeaway
Freshsales is contact-centric. Prospects live in Contacts, and lifecycle stages plus statuses stand in for a separate Leads module in the current (Suite-era) product. Leads arrive through web forms, chat/bots, email-to-contact conversion, import and API. They are routed by priority-ordered auto-assignment rules: round-robin, optionally scoped to a territory. Pro adds rule-based and Freddy AI scoring; Freddy also handles deduplication.

### Cited Findings
- Contact lifecycle stages (Growth+) are admin-defined. Admins add stages and statuses under Admin Settings > Contact lifecycle stages. — [pricing](https://www.freshworks.com/crm/pricing/); [KB lifecycle (via merge/contacts search)](https://crmsupport.freshworks.com/support/solutions/articles/50000002373-how-to-add-and-use-contacts-)
- Leads module: a Freshworks community thread says the newer Freshsales folds leads into Contacts with lifecycle stages. The legacy "classic" Freshsales had a Leads module that could be renamed. — [Community: leads Dec 2022](https://community.freshworks.com/freshsales-11250/leads-on-december-2022-27311). The public CRM API docs list no Lead resource; resources are Contacts, Accounts, Deals and so on. — [API docs](https://developers.freshworks.com/crm/api/)
- Sales emails can be converted into contacts. — [KB: convert sales emails](https://crmsupport.freshworks.com/support/solutions/articles/50000002614-how-to-convert-sales-emails-into-contacts-)
- Web forms (code-free, or tracking existing forms), a lead-generation bot (Freddy) and live chat are listed features. — [features](https://www.freshworks.com/crm/features/)
- Auto-assignment rules:
  - Conditions on module fields with AND/OR logic, assigned round-robin among selected users.
  - When several rules match, the highest-priority rule wins.
  - A rule without conditions acts as a catch-all.
  - Territory is optional.
  - Source: [KB: auto-assign records](https://crmsupport.freshworks.com/support/solutions/articles/50000002703-how-to-auto-assign-records-to-users-sales-owners-)
- Auto-assignment rules are capped at 50 on Pro (Suite) and lost on Growth (Suite). — [KB downgrade](https://crmsupport.freshworks.com/support/solutions/articles/50000002466-what-are-the-features-you-tend-to-lose-on-downgrade-)
- Load-balanced or capacity-based assignment is documented only for Freshdesk tickets and Freshchat (IntelliAssign), not for CRM records. — [KB IntelliAssign](https://crmsupport.freshworks.com/support/solutions/articles/50000002520-how-to-configure-intelliassign-)
- Contact scoring (Pro+) uses historical data, described as Freddy AI scoring. — [features](https://www.freshworks.com/crm/features/); [Freddy AI page](https://www.freshworks.com/crm/freddy-ai/)
- Dedup and merge:
  - Freddy flags duplicates matched on last name, name, company name and email; bulk dedup is supported.
  - The primary record wins; its blank fields fill from secondaries; secondaries are deleted permanently and cannot be unmerged.
  - Deals move to the primary only if they belong to the same account.
  - Subscription status follows the primary.
  - Sources: [KB merge contacts](https://crmsupport.freshworks.com/support/solutions/articles/50000002374-how-to-merge-contacts-); [KB bulk dedup](https://crmsupport.freshworks.com/support/solutions/articles/50000009957-how-to-remove-duplicate-contacts-in-bulk-from-freshsales-); [KB Freddy dedup](https://crmsupport.freshworks.com/support/solutions/articles/50000002561-how-to-identify-duplicate-contacts-using-freddy-)
- Auto-profile enrichment adds social and publicly listed info to contacts. Out-of-office detection reads incoming emails. — [features](https://www.freshworks.com/crm/features/)
- Contact API endpoints:
  - Create, upsert, bulk upsert (≤100 entities per request, ≤10 concurrent bulk jobs)
  - Bulk owner assignment
  - Clone, forget (GDPR), bulk delete
  - Activities
  - Source: [API docs](https://developers.freshworks.com/crm/api/)
- Nurturing: marketing journeys exist in the Suite/Freshmarketer. A KB article contrasts sales sequences with marketing journeys. — [KB sequence vs journey](https://crmsupport.freshworks.com/support/solutions/articles/50000002620-what-is-the-difference-between-sales-sequence-and-marketing-journeys-)

### Inferences
- Under this model, "lead conversion" means a lifecycle-stage change on the same contact record, not a record conversion. This is inferred from the contact-centric design and the missing Lead API.
- Ownership reassignment is done through bulk owner assignment (API and UI), auto-assignment rules and workflows.

### Gaps
- Whether a separate Leads module can still be enabled in current accounts. I found no current official KB article.
- How the Freddy predictive scoring model works and how it relates to rule-based scoring.
- Validation rules: no official documentation found.

## B. Accounts

### Takeaway
Accounts (`sales_accounts` in the API) support many-to-many links with contacts (up to 25 accounts per contact), parent/child hierarchy, Account 360 tabs, Freddy-based account dedup, and custom fields. Custom modules are Enterprise-only.

### Cited Findings
- A contact can be linked to multiple accounts, up to 25. Beyond that, a merge drops the extras. — [KB multiple accounts](https://crmsupport.freshworks.com/support/solutions/articles/50000002550-how-to-associate-multiple-accounts-to-a-contact-); [KB merge](https://crmsupport.freshworks.com/support/solutions/articles/50000002374-how-to-merge-contacts-)
- Account hierarchy: 25 nested levels, max 250 children per parent. An older 2019 article says 5 levels and 50 children. Parent-child links are not supported in data migration or workflows. — [KB account hierarchy](https://crmsupport.freshworks.com/support/solutions/articles/50000008694-account-hierarchy); conflicting [older KB](https://crmsupport.freshworks.com/support/solutions/articles/228769-how-to-associate-a-group-of-accounts-to-a-parent-account)
- Account 360 tabs. — [KB Account 360](https://crmsupport.freshworks.com/support/solutions/articles/50000008691-account-360-tabs)
- Freddy flags duplicate accounts and suggests "smart connections". — [KB](https://crmsupport.freshworks.com/support/solutions/articles/50000000964-how-to-identify-duplicate-accounts-and-make-smart-connections-using-freddy)
- Accounts can be merged. — [KB merge accounts](https://crmsupport.freshworks.com/support/solutions/articles/50000002552-how-to-merge-accounts-)
- Custom field limits: Growth allows 150 fields each on contacts, accounts, deals and custom modules. Dropdown, multi-select and radio fields allow up to 300 options. Custom modules: up to 20 modules and 630 fields in total, each module starting with 6 default fields and allowing up to 2 unique fields. — [KB custom field limits](https://crmsupport.freshworks.com/support/solutions/articles/50000002390-what-are-custom-field-limits-)
- Field types include text, date, checklist and formula. — [features](https://www.freshworks.com/crm/features/)
- Workflows can tag records (add or remove tag) and add them to lists. "Marketing lists" and smart "segments" exist. — [KB workflow](https://crmsupport.freshworks.com/support/solutions/articles/50000002143-how-to-configure-a-workflow-); [features](https://www.freshworks.com/crm/features/)

### Gaps
- Account-level dedup rules beyond Freddy.
- Account team permission specifics.

## C. Deals

### Takeaway
Deals offer multiple pipelines (Growth loses this on downgrade), custom stages, a Kanban view, weighted pipelines, rotten-deal aging, and forecasting with commit/best-case categories. Freddy deal insights tag deals as likely to close, trending, at risk, gone cold or neutral. Products attach to deals and compute deal value; CPQ documents generate quotes.

### Cited Findings
- Multiple pipelines with custom stages. Product catalog lines auto-calculate deal value. Sales goals. Forecasting by marking deals commit or best case. "Rotten deals" are flagged by a configured deal age. — [features](https://www.freshworks.com/crm/features/)
- Plan limits: multiple pipelines are lost on downgrade to Growth; visual and weighted pipelines are lost on Free. — [KB downgrade](https://crmsupport.freshworks.com/support/solutions/articles/50000002466-what-are-the-features-you-tend-to-lose-on-downgrade-)
- Forecasting is enabled in Admin Settings, with up to 5 forecast categories (2 built-in, 3 custom). There are hierarchy and team views, and access is role-controlled. It is lost on downgrade from Enterprise; pricing lists "forecasting insights" under Enterprise. — [KB sales forecasting](https://crmsupport.freshworks.com/support/solutions/articles/50000002881-how-to-predict-revenue-from-your-team-); [pricing](https://www.freshworks.com/crm/pricing/)
- Freddy deal insights (Pro+) tag each deal as "likely to close / trending / at risk / gone cold / neutral". Freddy can also help identify and commit deals to the forecast. — [KB summaries search result](https://crmsupport.freshworks.com/support/solutions/articles/50000010085-how-to-use-freddy-powered-summaries-in-freshsales-); [KB Freddy commit deals](https://crmsupport.freshworks.com/support/solutions/articles/50000002883-how-to-use-freddy-to-identify-and-commit-to-deals-)
- Lost reason is an admin-editable dropdown field. A deal timeline view exists. The Kanban card fields are configurable. — [KB dropdowns](https://crmsupport.freshworks.com/support/solutions/articles/50000002572-how-to-customize-dropdown-lists-); [KB deal timeline](https://crmsupport.freshworks.com/support/solutions/articles/50000002884-what-is-the-deal-timeline-view-how-to-use-the-deal-timeline-view-); [KB Kanban](https://crmsupport.freshworks.com/support/solutions/articles/50000003021-how-to-customise-information-displayed-for-deals-in-kanban-view-)
- Record teams (deal, contact and account teams) give multiple users access, and team permissions are configured per role. Deal teams are lost on downgrade. — [KB record teams](https://crmsupport.freshworks.com/support/solutions/articles/50000002416-how-to-create-and-use-record-teams-)
- Win-loss analysis and conversion reports. — [features](https://www.freshworks.com/crm/features/)

### Gaps
- How the stage probability field is configured.
- Exact rotten-deal configuration and minimum plan (the downgrade list mentions it).
- Stage-history reports.

## D. Activities

### Takeaway
Activities include tasks, appointments/meetings, call logs, notes, and custom sales activities with outcomes (Pro+). Google and Office 365 calendars sync two-way. Sales sequences (Pro+) mix email, email reminders, follow-up tasks, call reminders and SMS.

### Cited Findings
- API resources: Notes, Tasks, Appointments, Sales Activities (CRUD), plus a manual phone call log. — [API docs](https://developers.freshworks.com/crm/api/)
- Custom sales activities (Pro+) define activity types with outcomes. — [features](https://www.freshworks.com/crm/features/); [pricing](https://www.freshworks.com/crm/pricing/)
- Google Calendar and Office 365 sync is two-way. Events show on the Activities dashboard and on contact activity sections. — [KB Google cal](https://crmsupport.freshworks.com/support/solutions/articles/50000002453-how-to-sync-my-google-calendar-); [KB O365](https://crmsupport.freshworks.com/support/solutions/articles/50000005595-how-to-sync-my-microsoft-office-365-calendar-); [KB calendar sync](https://crmsupport.freshworks.com/support/solutions/articles/50000008780-calendar-sync)
- Sales sequences: see section F for mechanics. — [KB sequences](https://crmsupport.freshworks.com/support/solutions/articles/50000002443-what-are-sales-sequences-how-to-configure-a-sequence-)
- Mobile check-in for in-person meetings, voice notes, and Google Maps directions. — [features](https://www.freshworks.com/crm/features/)

### Gaps
- A native meeting scheduler (booking links).
- Recurring tasks.
- Email send-later scheduling.
- None of these was found in the official sources fetched.

## E. Communication

### Takeaway
Email uses Gmail/M365 two-way or one-way sync with templates, bulk email and tracking. The built-in phone is Freshcaller-based, with numbers, recording, masking and a power dialer, consuming phone credits. Chat and WhatsApp run on Freshchat infrastructure; WhatsApp connects via Meta embedded signup under Admin > Channels > WhatsApp. SMS goes through an integrated provider. Apple Business Chat is supported.

### Cited Findings
- Email:
  - Gmail and Microsoft 365, two-way sync (incoming and outgoing) or one-way (CRM to mailbox; no historical import in one-way).
  - Custom IMAP/SMTP servers are supported.
  - Sources: [KB connect email](https://crmsupport.freshworks.com/support/solutions/articles/50000002490-how-to-connect-my-email-with-freshsales-); [KB custom servers](https://crmsupport.freshworks.com/support/solutions/articles/50000002496-how-to-use-custom-email-servers-to-send-and-receive-emails-)
- Bulk email tracks opens, clicks and bounces. The limits conflict:
  - The bulk email article gives Growth 250, Pro 1,000, Enterprise 5,000 per day per user.
  - The SMTP-limit article frames limits per account, scaled by active users, and allows 300 emails through a connected mailbox before switching to product SMTP.
  - Sources: [KB bulk email](https://crmsupport.freshworks.com/support/solutions/articles/50000002610-how-to-send-bulk-email-to-contacts-); [KB sales email limit](https://crmsupport.freshworks.com/support/solutions/articles/50000002159-what-is-the-sales-email-limit-for-an-account-per-day-based-on-their-plans-)
- Phone (Freshcaller-based):
  - Call recording is on by default per number, with record-type options, manual recording, and an IVR opt-in ("press 1"). Recording carries an extra charge of USD 0.003/min.
  - Number masking uses a verified caller ID (6-digit code).
  - Call cost is counted in phone credits.
  - A power dialer is available on Estate/Forest; these are legacy plan names.
  - Sources: [KB call recording](https://crmsupport.freshworks.com/support/solutions/articles/50000002653-how-to-configure-call-recording-); [KB recording opt-in](https://crmsupport.freshworks.com/support/solutions/articles/50000002655-how-to-enable-call-recording-opt-in-); [KB masking](https://crmsupport.freshworks.com/support/solutions/articles/50000002651-how-to-mask-your-phone-number-); [KB Freshcaller pricing](https://crmsupport.freshworks.com/support/solutions/articles/50000005963-understanding-freshcaller-pricing-plans); [KB call metrics](https://crmsupport.freshworks.com/support/solutions/articles/50000005808-filtering-call-metrics)
- WhatsApp:
  - Admin Settings > Channels > WhatsApp > Start Setup, connect a Facebook account, then verify a number by SMS or voice. Numbers can be used while Meta reviews the business.
  - Up to 25 numbers.
  - Unverified businesses are limited to 250 business-initiated conversations per 24h and 250 templates.
  - Templates are created in Meta WhatsApp Manager.
  - Outside the 24h window, only approved templates can be sent.
  - An older Suite flow used Admin Settings > WhatsApp for business > Add number.
  - Sources: [KB WhatsApp onboarding](https://crmsupport.freshworks.com/support/solutions/articles/50000004446-integrating-your-whatsapp-business-account); [KB overview](https://crmsupport.freshworks.com/support/solutions/articles/50000004438-overview-of-whatsapp-business-integration); [KB templates](https://crmsupport.freshworks.com/support/solutions/articles/50000004439-working-with-whatsapp-message-templates); [KB WABA](https://crmsupport.freshworks.com/support/solutions/articles/50000006532-introduction-to-your-waba-whatsapp-business-account-)
- WhatsApp campaigns can be sent from customer journeys (Suite). A WhatsApp catalog can be used in the Freshchat bot builder. — [KB WA campaigns](https://crmsupport.freshworks.com/support/solutions/articles/50000003718-send-proactive-messages-using-whatsapp-campaigns-in-customer-journey); [KB WA catalog](https://crmsupport.freshworks.com/support/solutions/articles/50000006669-setting-up-whatsapp-catalogue-with-freshchat)
- Chat with website visitors and chat campaigns; WhatsApp Business; Apple Business Chat (iMessage); SMS via an integrated provider. — [features](https://www.freshworks.com/crm/features/)
- Activity timeline across channels and highlight cards. — [features](https://www.freshworks.com/crm/features/)

### Inferences
- WhatsApp uses Meta's embedded signup with Freshworks acting as the provider, i.e. Cloud API/BSP-style. Freshworks does not use the term "BSP" in the fetched text.

### Gaps
- Current phone-credit per-minute rates and number rental prices for Freshsales.
- Which plans include the power dialer under the current Growth/Pro/Enterprise names.
- Facebook Messenger and Instagram availability inside Freshsales, as opposed to Freshchat only.
- WhatsApp per-conversation markup.

## F. Automation

### Takeaway
Workflows cover Contacts, Accounts, Deals, Tasks, Meetings, Call logs and Custom modules, with record-action triggers (Growth+) and date/time triggers (Pro+). Each workflow allows at most 10 conditions and 5 actions. Workflows run sequentially in list order. Caps are 20 workflows on Growth and 50 on Pro. Sequences are Pro+, with per-user caps.

### Cited Findings
- Triggers: created, or created/updated (Growth+); daily, weekly or monthly at a set time (Pro+). Recurrence can be once per record or every time conditions are met. — [KB configure workflow](https://crmsupport.freshworks.com/support/solutions/articles/50000002143-how-to-configure-a-workflow-)
- Conditions: up to 10, with Any/All groups joined by AND/OR. Operators include "is changed", relative dates and "in last/next n days". — same source
- Actions (up to 5):
  - Update fields (fixed, reference, relative or add/subtract)
  - Update primary account / related deals / related accounts
  - Webhook
  - Send email to owner, contact, related contacts or meeting attendees
  - Add task, add deal
  - Send SMS to owner or contacts
  - Add/remove tag
  - Add team members
  - Add to/remove from list
  - Source: same KB
- Execution: workflows triggered together run in list order and can be reordered. The chain stops at the bottom of the list, so the last workflow cannot re-trigger the first. Entry point and record type are fixed after creation. — same KB
- Workflow count limits: Growth 20, Pro 50 (downgrade article). An older article gives 15/25/100 for the legacy Garden/Estate/Forest plans. — [KB downgrade](https://crmsupport.freshworks.com/support/solutions/articles/50000002466-what-are-the-features-you-tend-to-lose-on-downgrade-); [legacy KB](https://support.freshsales.io/support/solutions/articles/228432-how-to-configure-workflow-)
- Webhooks are configured in Admin Settings > Webhooks and support a test with dummy payloads. Troubleshooting covers 400, 404 and 429; the article describes no CRM-side log. — [KB webhook troubleshooting](https://crmsupport.freshworks.com/support/solutions/articles/50000014405-webhook-troubleshooting-for-freshsales)
- Sales sequences:
  - Steps: email, email reminder, follow-up task, call reminder, SMS, scheduled by day, at a set time and timezone, with weekends optionally excluded.
  - Classic and smart (behaviour-based) modes.
  - Up to 8 step conditions.
  - Default exits: all steps done, reply, unsubscribe, bounce. No re-entry. A running sequence cannot be edited; clone it instead.
  - Audience comes from up to 8 filters, saved views or manual adds, and is re-evaluated at each run.
  - Limits: Pro 10 sequences and 1,000 sequence emails per user; Enterprise 25 and 2,000; Free and Growth 0.
  - Sequences are user-scoped and controlled by permissions.
  - Source: [KB sequences](https://crmsupport.freshworks.com/support/solutions/articles/50000002443-what-are-sales-sequences-how-to-configure-a-sequence-)
  - Conflict: the downgrade article says Growth has 5 sequences per user. — [KB downgrade](https://crmsupport.freshworks.com/support/solutions/articles/50000002466-what-are-the-features-you-tend-to-lose-on-downgrade-)
- Internal notifications for custom events (sign-ups, upgrades); Slack collaboration. — [features](https://www.freshworks.com/crm/features/)

### Gaps
- Workflow execution logs and history UI.
- Webhook retry and timeout policy.
- Approval processes (deal or discount approvals): none found.
- Enterprise workflow cap.
- Event-based triggers such as email opens: the KB mentions "event-based workflows" but gives no details.

## G. Marketing (Suite / Freshmarketer)

### Takeaway
Marketing comes through the Suite / Freshmarketer: visual email builder, journey builder, segments, marketing lists, web forms, landing pages, pop-ups, CRO add-on, WhatsApp/SMS campaigns, and attribution reports. Capacity is limited by marketing contacts.

### Cited Findings
- Features: visual drag-and-drop email builder; journey builder with triggers, actions, controls and delays, plus autoresponders; smart segments by demographics, geography and behaviour; marketing lists; web forms; no-code landing pages; CRO (heatmaps, session replay, A/B tests); attribution reports. — [features](https://www.freshworks.com/crm/features/)
- Suite limits:
  - Email campaigns per month: Free 200, Growth 3x purchased contacts, Pro 5x.
  - Email templates: Growth 20, Pro 100.
  - Active journeys: Growth 5, Pro 20.
  - Custom domains: Growth 1, Pro 10.
  - Pop-ups: Free 2 (branded), Growth 3, Pro 10.
  - Active contacts: Free 100, Growth 1,000, Pro 3,000 (legacy figures).
  - Source: [KB downgrade](https://crmsupport.freshworks.com/support/solutions/articles/50000002466-what-are-the-features-you-tend-to-lose-on-downgrade-)
- Marketing contacts: 500 included; add-on from $100 per 5,000/mo. — [Suite pricing](https://www.freshworks.com/crm/suite/pricing/)

### Gaps
- Attribution model details.
- SMS campaign provider and pricing.

## H. Support (Freshdesk)

### Takeaway
There is no native ticketing in Freshsales. The Freshdesk integration syncs contacts and accounts (two-way or one-way) and shows tickets on contact and account pages and in a Tickets module.

### Cited Findings
- Tickets appear in a Tickets section on contact details and in a Tickets module, filterable by contact, account and status. Tickets sync to contacts, not to the Accounts module. Sync runs every 15 min, or every 12h per an older article, with "Sync data now" on demand. Configuration: Admin > Create tasks and tickets; Admin > Sync contacts and accounts. Sync directions: two-way, FS→FD or FD→FS. Only contacts with an email or unique external ID sync. — [KB view FD tickets](https://crmsupport.freshworks.com/support/solutions/articles/50000003982-how-to-view-freshdesk-tickets-in-the-crm-); [KB integrate FD](https://crmsupport.freshworks.com/support/solutions/articles/50000002457-how-to-integrate-freshsales-with-freshdesk-)
- Freshsales can be enabled as an add-on inside a Customer Service Suite account. — [KB](https://crmsupport.freshworks.com/support/solutions/articles/50000009560-enabling-freshsales-as-an-add-on-in-your-suite-account)
- Freshsuccess integration provides customer health data. — [features](https://www.freshworks.com/crm/features/)

### Gaps
- SLA and portal: these belong to Freshdesk; I found nothing CRM-native.

## I. Reports

### Takeaway
Reporting includes standard, custom, attribution, conversion and win-loss reports, plus an activity home dashboard. Advanced metrics are Pro+ and forecasting insights are Enterprise.

### Cited Findings
- Standard reports; custom reports with chosen metrics, charts and widgets; attribution; conversion; win-loss. — [features](https://www.freshworks.com/crm/features/)
- Plan limits: Growth loses advanced metrics (vs Pro). Free loses the activity home dashboard and default and custom reports. — [KB downgrade](https://crmsupport.freshworks.com/support/solutions/articles/50000002466-what-are-the-features-you-tend-to-lose-on-downgrade-)

### Gaps
- Scheduled or emailed reports and exports.
- Dashboard limits.
- Funnel analytics specifics.

## J. Permissions and security

### Takeaway
Custom roles (Pro+, 50) can set per-action data scopes (all, territory/group, or owned). Record teams, territories with hierarchy, record types, and field-level permissions (Enterprise, editable/read-only/hidden) round this out. Audit logs and sandbox are Enterprise. Freshworks holds ISO 27001:2022 and SOC 2 Type 2, with data centres in the US, EU, India, Australia and the Middle East.

### Cited Findings
- Roles: a default data scope per role (all records, or territory/group), now with granular per-action access (create, import, assign, share). Example: view all records but edit only owned ones. — [KB roles](https://crmsupport.freshworks.com/support/solutions/articles/50000002412-how-to-configure-roles-and-manage-user-permissions-)
- Custom roles and sales teams: 50 each on Pro, lost on Growth. — [KB downgrade](https://crmsupport.freshworks.com/support/solutions/articles/50000002466-what-are-the-features-you-tend-to-lose-on-downgrade-)
- Territory management (Pro+) and territory hierarchy. — [KB territory hierarchy](https://crmsupport.freshworks.com/support/solutions/articles/50000009235-what-is-territory-hierarchy-and-how-can-i-enable-it-)
- Record types give different processes and access rules by role, and can be applied to workflows and auto-assignment. — [KB record types](https://crmsupport.freshworks.com/support/solutions/articles/50000004000-what-are-record-types-and-how-to-use-them-); [KB record types in workflows](https://crmsupport.freshworks.com/support/solutions/articles/50000004002-how-to-apply-record-types-to-workflows-and-auto-assignment-rules-)
- Field permissions (editable, read-only, hidden), audit logs and custom roles. — [features](https://www.freshworks.com/crm/features/)
- Enterprise: field-level permissions, sandbox, audit logs. — [pricing](https://www.freshworks.com/crm/pricing/)
- Compliance: ISO/IEC 27001:2022, SOC 2 Type 2, SOC 3, Cyber Essentials, TX-RAMP, CCPA, EU-US DPF. — [Trust Center](https://trust.freshworks.com/); [GDPR](https://www.freshworks.com/gdpr/company/)
- Regions: NAT IPs are listed for US, EU, India, Australia and ME, used for webhook and integration allowlisting. — [KB allowlist NAT IPs](https://crmsupport.freshworks.com/support/solutions/articles/50000005619-allowlist-nat-ips)
- SSO via Freshworks org-level SSO. — [Freshworks SSO NAT IP](https://support.freshworks.com/support/solutions/articles/50000010733-nat-ip-address-whitelisting-for-sso)
- An IT Administration overview exists. — [KB IT admin](https://crmsupport.freshworks.com/support/solutions/articles/50000008760-it-administration-overview)

### Gaps
- Freshsales login IP restrictions: the official docs found cover only Freshdesk.
- Session timeout settings.
- Login history.
- Sandbox mechanics (copy, refresh, deploy): stated on pricing but no KB found.

## K. Extensibility and API

### Takeaway
Extensibility comes from:
- Custom fields and modules (Enterprise: 20 modules)
- A REST API using per-user API keys (`Authorization: Token token=…`)
- Plan-based rate limits (1k / 2k / 5k per hour)
- Webhooks
- FDK apps on the Freshworks Developer Platform: front-end, serverless with product events such as onDeal, and entity storage as custom objects (5 entities per app, 10k records each)
- A Marketplace with 100+ integrations

### Cited Findings
- API:
  - Base URL `https://<domain>.myfreshworks.com/crm/sales/api/<resource>`.
  - Per-user key under Profile Settings > API Settings. No OAuth is described.
  - 25 records per page by default.
  - Bulk upsert: ≤100 entities per request, ≤10 concurrent jobs, tracked through Job Status.
  - Endpoints for search/lookup, CPQ products and documents, files, custom modules, and selectors.
  - Source: [API docs](https://developers.freshworks.com/crm/api/)
- Rate limits: Free and Growth 1,000/h (16/min), Pro 2,000/h (33/min), Enterprise 5,000/h (83/min); 429 when exceeded. — [KB webhook troubleshooting](https://crmsupport.freshworks.com/support/solutions/articles/50000014405-webhook-troubleshooting-for-freshsales). The API docs state a flat 1,000/h per account. — [API docs](https://developers.freshworks.com/crm/api/)
- Entity storage (Freshsales Suite): FDK ≥8.5.0, `entities.json`, max 5 entities per app per account, 10,000 records per entity. Data is private to the app. Accessed via `client.db.entity` or `$db.entity`. — [Dev docs entity storage](https://developers.freshworks.com/docs/app-sdk/v2.3/freshsales-suite/data-store/entity-storage/)
- Serverless product events for Freshsales Suite, e.g. onDeal events. — [Dev docs onDeal](https://developers.freshworks.com/docs/app-sdk/v2.3/freshsales-suite/serverless-apps/product-events/ondeal/)
- Front-end app events. — [Dev docs events](https://developers.freshworks.com/docs/app-sdk/v2.3/freshsales-suite/front-end-apps/events-method/)
- Marketplace (100+ apps); Gmail and Outlook add-ons. — [features](https://www.freshworks.com/crm/features/)

### Gaps
- Custom buttons.
- A layout editor beyond record types.
- Developer-platform custom objects GA status for Freshsales.

## L. AI (Freddy)

### Takeaway
Freddy features bundled in Freshsales plans:
- Pro: contact scoring, deal insights, AI sales emails
- Enterprise: forecasting insights
- Also: duplicate detection, out-of-office detection, contact and account summaries, email generation with tones

Customer-facing Freddy AI Agent bots are metered at $49 per 100 sessions. A Freshsales-specific paid Copilot SKU is unverified.

### Cited Findings
- Freddy AI page labels:
  - "Copilot": contact scoring, duplicate resolution, email generation with tones.
  - "Insights": deal insights and risk signals, email parsing, next best actions.
  - The page lists no plans or prices.
  - Source: [Freddy AI page](https://www.freshworks.com/crm/freddy-ai/)
- Contact and account summaries on detail pages cover an overview, the latest email thread summary with sentiment, recent notes, and deals; account summaries add contacts. Admins control visibility. — [KB Freddy summaries](https://crmsupport.freshworks.com/support/solutions/articles/50000010085-how-to-use-freddy-powered-summaries-in-freshsales-)
- Email conversation summarizer and email draft generator KB articles exist; the draft generator article is support-oriented. — [KB summarizer](https://crmsupport.freshworks.com/support/solutions/articles/50000006164-email-conversation-summarizer); [KB draft generator](https://crmsupport.freshworks.com/support/solutions/articles/50000009012-email-draft-generator)
- Plan gating: contact scoring and deal insights on Pro; forecasting insights on Enterprise. — [pricing](https://www.freshworks.com/crm/pricing/)
- A Freshworks AI guide states Freddy AI is available from Pro at no extra cost. — [Freshworks sales AI guide](https://www.freshworks.com/sales/ai-guide/)
- AI Agent pricing and session rules: see the pricing section. — [pricing](https://www.freshworks.com/crm/pricing/)

### Gaps
- Model and provider details.
- Usage caps on bundled Copilot-style features.
- Whether Freshsales sells a per-user Copilot add-on in 2026 (the KB price applies to Freshdesk and Freshchat).

## M. Other

### Takeaway
- CPQ: documents and quotes from templates, products, Dropbox Sign e-signature. Branded documents is a $19/user add-on.
- Also: multi-currency, multi-language, a mobile app with offline mode, file storage limits.
- Invoices, orders, contracts as objects, customer portal and backup/restore: not found.

### Cited Findings
- CPQ:
  - Quotes, contracts and other documents from templates with branded headers and footers. Templates live in Admin > Account Settings > Document Templates, with placeholders for record values.
  - Products are pulled from the Products module.
  - Up to 20 document types.
  - E-signature via Dropbox Sign: not on the free CPQ license, max 50 signatures per account, signing order set on the template.
  - Sources: [KB CPQ add-on](https://crmsupport.freshworks.com/support/solutions/articles/50000003241-what-is-cpq-add-on-how-does-the-add-on-work-); [KB eSign](https://crmsupport.freshworks.com/support/solutions/articles/50000005700-how-to-add-esignatures-to-quotes-); [KB doc templates](https://crmsupport.freshworks.com/support/solutions/articles/50000003229-how-to-create-document-templates-); [KB documents](https://crmsupport.freshworks.com/support/solutions/articles/50000003231-what-are-documents-how-to-enable-documents-)
- Products API: bulk ops and deal product pricing. — [API docs](https://developers.freshworks.com/crm/api/)
- Multi-currency with automatic conversion; multi-language UI. — [features](https://www.freshworks.com/crm/features/)
- Mobile: offline mode (records stored locally), check-in, voice notes, Google Maps. — [features](https://www.freshworks.com/crm/features/)
- File storage: Growth 2GB/user, Pro 5GB/user (Suite). Quick Access files: Growth 10, Pro 25. — [KB downgrade](https://crmsupport.freshworks.com/support/solutions/articles/50000002466-what-are-the-features-you-tend-to-lose-on-downgrade-)
- GDPR "forget" endpoint for contacts, accounts and deals. — [API docs](https://developers.freshworks.com/crm/api/)

### Inferences
- "Branded documents" ($19/user) appears to be the current name of the CPQ add-on. This is inferred from the matching scope.

### Gaps
- Price books.
- Invoices and orders.
- QuickBooks and Xero: likely marketplace apps, not verified.
- Data migration tooling from other CRMs.
- Backup and restore.
- Per-product data residency choice for Freshsales.

## UI/UX

### Takeaway
The official docs confirm several UI patterns:
- Kanban deal board with configurable card fields
- Record detail pages with a customizable summary section, details section, activity timeline and highlight cards
- Account 360 tabs
- Deal timeline view
- An activities dashboard

### Cited Findings
- Summary section, details section, activity timeline and highlight cards. — [features](https://www.freshworks.com/crm/features/)
- Kanban card configuration. — [KB Kanban](https://crmsupport.freshworks.com/support/solutions/articles/50000003021-how-to-customise-information-displayed-for-deals-in-kanban-view-)

### Gaps
- Left icon navigation and a unified inbox are widely observed in the product but were not confirmed in the sources fetched here (unverified).
