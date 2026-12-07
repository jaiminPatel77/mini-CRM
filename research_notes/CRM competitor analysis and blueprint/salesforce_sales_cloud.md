# Salesforce Sales Cloud (and adjacent Salesforce clouds): Feature and Architecture Dossier, December 2026

**Evidence labels used throughout (read first):**
- **[V]**: I checked this in this session by fetching or searching the cited page (Dec 2026).
- **[D]**: This comes from Salesforce's official documentation as I knew it before this session. The URL points to the official article, but I did **not** re-fetch it this session, because help.salesforce.com renders with JavaScript and developer.salesforce.com/docs returned HTTP 403 to automated fetches. Treat [D] facts as accurate for the platform's long-standing mechanics, but spot-check the numbers. Salesforce raises limits from release to release.
- **[I]**: My own inference. It has no source.
- Help article URLs use the form `https://help.salesforce.com/s/articleView?id=<id>&type=5`. Salesforce periodically renames article IDs (for example `sf.` to `sales.` or `platform.`), but old IDs usually redirect.

**Big 2026 context change [V]:** On **3 Sep 2026** Salesforce replaced its edition line-up with **Core / Advanced / Max** "Agentforce Sales / Service / Industries Editions". Core is benchmarked against legacy **Enterprise**, Advanced against legacy **Unlimited**, and Max takes over **Agentforce 1 Edition** pricing. Existing customers keep their legacy pricing ([Salesforce news, "Salesforce simplifies editions 2026"](https://www.salesforce.com/news/stories/salesforce-simplifies-editions-2026/)). Most help docs and the limits tables still use the names Professional / Enterprise / Unlimited / Performance / Developer. **Unknown:** whether the Core/Advanced/Max limits tables map 1:1 onto the EE/UE limits tables (inferred yes [I]).

---

## Q0. Editions, pricing, and what is bundled (late 2026)

### Takeaway
The current US list prices, billed annually, are: Free Suite $0, Starter Suite $25 (monthly or annual billing), Pro Suite $100, Core $195, Advanced $395, Max $550 per user/month. Core and above bundle Agentforce, Slack, Tableau Next, Premier Success, and an org-level Flex Credit pool (500K / 1M / 2.75M). Agentforce is otherwise sold via Flex Credits ($500 per 100K credits, 20 credits per action), via $2 per conversation, or via $150/user/month add-ons.

### Cited Findings
- **Sales Cloud price table (USD per user/month)** [V]: Free Suite $0; **Starter Suite $25** (monthly or annual); **Pro Suite $100** (annual); **Core $195** (annual); **Advanced $395** (annual); **Max $550** (annual). GBP equivalents are £20 / £80 / £156 / £316 / £440 — [Sales pricing page](https://www.salesforce.com/sales/pricing/)
- **Starter Suite** [V]: lead, account, contact and opportunity management; built-in sales flows and lead routing; "AI email, event, and contact syncing"; dynamic email marketing and analytics — [pricing](https://www.salesforce.com/sales/pricing/)
- **Pro Suite** [V]: everything in Starter, plus more customization and automation, **sales quoting and forecasting**, and AgentExchange (AppExchange) access. Premier Support is an optional add-on — [pricing](https://www.salesforce.com/sales/pricing/)
- **Core** [V]: "Everything in Professional Edition" plus Premier Success, Slack Business+, Tableau Next and built-in AI. **500K Flex Credits per org** — [pricing](https://www.salesforce.com/sales/pricing/)
- **Advanced** [V]: Core plus enhanced security, more AI, expanded data capacity, **Sales Programs, Backup & Recover, Archive, Data Detect, Security Center**. **1M Flex Credits per org** — [pricing](https://www.salesforce.com/sales/pricing/)
- **Max** [V]: Advanced plus "Advanced Momentum", **Agentforce for Sales and Agentforce Coworker, Salesforce Spiff, Sales Planning, Sales Programs, Salesforce Maps**, Tableau Next and Slack Enterprise+. **2.75M Flex Credits per org per year** — [pricing](https://www.salesforce.com/sales/pricing/)
- **Edition reset of 3 Sep 2026** [V]:
  - Core is said to offer "70% more value than" legacy Enterprise Edition. Advanced corresponds to legacy Unlimited. Max keeps Agentforce 1 Edition pricing, and Agentforce 1 customers can upgrade to Max at no extra cost.
  - Every edition bundles Agentforce, Slack/Slackbot, Tableau Next, data security, Premier Success and Flex Credits.
  - Max will gain "Headless 360 capacity" in future.
  - Legacy customers' pricing "remains unchanged".
  - Source: [Salesforce news](https://www.salesforce.com/news/stories/salesforce-simplifies-editions-2026/)
- **Listed add-ons** [V]: Agentforce for Sales from $150/user/mo; Sales Programs from $100; **Revenue Intelligence from $220**; **Revenue Cloud from $200**; **Partner Relationship Management (Experience Cloud PRM) from $10/login/mo**. Flex Credit top-ups, Premier Support, the Lead Nurture and Prospecting agents, and Developer Pro sandboxes are "available for purchase" with no price shown — [pricing](https://www.salesforce.com/sales/pricing/)
- **Agentforce pricing models** [V]:
  - **Flex Credits** cost $500 per 100,000 credits. An Agentforce action costs 20 credits (about $0.10) and a Voice action 30 credits (about $0.15). Credits do not roll over, and there is no overage penalty.
  - **Conversations** cost $2 each for customer-facing agents. This model cannot be mixed with Flex Credits in the same org.
  - **Per-user add-ons**: Agentforce add-ons for Sales, Service, or Field Service cost $150/user/mo with unmetered employee use. Industries add-ons cost $175.
  - **Licenses**: the Agentforce User License is $5/user/mo and is metered via Flex Credits. The Agentforce Coworker license is $50/user/mo.
  - **Salesforce Foundations ($0)** includes Agentforce Builder, Prompt Builder, Agent Script, Coworker and Agentforce Vibes.
  - **Buying models**: Pre-Purchase, Pre-Commit and PayGo.
  - Source: [Agentforce pricing](https://www.salesforce.com/agentforce/pricing/)
- **Legacy prices** [D, not re-verified]: Enterprise $175 and Unlimited $350 after the August 2025 increase (previously $165 / $330); Agentforce 1 Sales $550. Treat these as unverified. Legacy editions no longer appear on the pricing page [V: absence confirmed on the [pricing page](https://www.salesforce.com/sales/pricing/)].

### Inferences
- [I] Salesforce now sells AI, analytics (Tableau Next), collaboration (Slack) and a success plan as a single bundle in every tier above Pro. A competitor will be compared against $195/user for "mid-market" capability.
- [I] Core is the old Enterprise feature set (it is "Everything in Professional" plus extras). Platform limits (API, storage, sandboxes) most likely follow the legacy EE/UE allocations.

### Gaps
- No public per-edition limits document for Core, Advanced, or Max. The "Salesforce Features and Edition Allocations" PDF could not be fetched this session (salesforce.com PDF hosting and developer docs returned 403).
- No public price for additional Flex Credits within editions, or for Sales Engagement as a separate SKU.
- "Momentum" and "Advanced Momentum" (data-capture features) are not described in detail on the pages fetched.

---

## A. Leads

### Takeaway
Lead management is native in every edition. It has these parts:
- **Capture**: Web-to-Lead, plus imports via Data Import Wizard or Data Loader.
- **Assignment**: one active assignment rule per object, made of ordered rule entries; the first match wins.
- **Routing**: queues, plus Omni-Channel or Flow for round-robin.
- **Data quality**: matching rules (exact or fuzzy algorithms) combined with duplicate rules (allow, alert, or block).
- **Conversion**: a fixed Lead→Account/Contact/(Opportunity) conversion with admin-defined custom field mapping.

There is no native "email-to-lead" (only Email-to-Case). Lead scoring and enrichment are AI or partner features.

### Cited Findings
- **Web-to-Lead** [D]: Admin generates an HTML form snippet that POSTs to `https://webto.salesforce.com/servlet/servlet.WebToLead` with the org ID; optional reCAPTCHA. **Daily limit of 500 leads per 24 hours**; excess requests are queued and processed later, and the default lead creator gets an email. Leads are assigned via the active lead assignment rule if "Assign using active assignment rule" is set. Auto-response rules can send templates — [Web-to-Lead help](https://help.salesforce.com/s/articleView?id=sf.setting_up_web-to-lead.htm&type=5); [Web-to-Lead limits](https://help.salesforce.com/s/articleView?id=sf.customize_leads_web_limits.htm&type=5)
- **Email-to-lead**: no native feature. Email-to-Case exists for Cases only; leads from email require an Apex `Messaging.InboundEmailHandler` (Email Services), Flow, or an AppExchange app [D] — [Email Services (Apex)](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_classes_email_inbound_using.htm)
- **Import** [D]:
  - **Data Import Wizard** (browser) handles up to **50,000 records** per job for accounts, contacts, leads, solutions, campaign members, and custom objects, with duplicate checks.
  - **Data Loader** (client app built on SOAP/Bulk API) handles up to **5 million** records and requires API access.
  - Sources: [Data Import Wizard](https://help.salesforce.com/s/articleView?id=sf.data_import_wizard.htm&type=5); [Data Loader guide](https://developer.salesforce.com/docs/atlas.en-us.dataLoader.meta/dataLoader/data_loader.htm)
- **Lead assignment rules** [D]:
  - Only **one rule is active per object**; it contains ordered **rule entries**.
  - Each entry has criteria (field filters or formula) and assigns to a user or queue, optionally with a notification template.
  - Entries are evaluated in **sort order and the first match wins**. If nothing matches, the lead goes to the "Default Lead Owner".
  - Rules fire on UI create (with a checkbox), Web-to-Lead, import, or API (via the `AssignmentRuleHeader`), or from Flow/Apex `Database.DMLOptions.assignmentRuleHeader`.
  - Sources: [Assignment Rules](https://help.salesforce.com/s/articleView?id=sf.customize_leadrules.htm&type=5); [DMLOptions](https://developer.salesforce.com/docs/atlas.en-us.apexref.meta/apexref/apex_methods_system_database_dmloptions.htm)
- **Queues** [D]: queues are groups (Group.Type = 'Queue') that can own records of supported objects (Lead, Case, custom objects, and others). Members pick or "accept" records. Queue membership grants access to queue-owned records — [Queues](https://help.salesforce.com/s/articleView?id=sf.setting_up_queues.htm&type=5)
- **Round-robin** [D, I]:
  - There is no single "round-robin" toggle on the core platform.
  - Documented patterns:
    - **Omni-Channel** routing. It works with any queue-enabled object, including Leads, and supports "Least Active" or "Most Available" routing models with capacity per agent ([Omni-Channel routing configurations](https://help.salesforce.com/s/articleView?id=sf.omnichannel_routing_configurations.htm&type=5)).
    - Flow-based distribution.
    - An auto-number plus `MOD()` formula used inside assignment-rule criteria.
    - AppExchange apps (for example LeanData and Distribution Engine).
  - Starter Suite markets "built-in lead routing" [V] ([pricing](https://www.salesforce.com/sales/pricing/)).
- **Einstein Lead Scoring** [D]:
  - Produces a predictive score of 1–99 plus "top factors".
  - Builds an org-specific model when there is enough history (roughly ≥1,000 leads created and ≥120 converted in the last 6 months). Otherwise it uses a global model.
  - Shown on a lead component and in list views. Historically part of the Sales Cloud Einstein add-on, and included in Unlimited and Einstein/Agentforce 1 editions.
  - Source: [Einstein Lead Scoring](https://help.salesforce.com/s/articleView?id=sf.einstein_sales_els_requirements.htm&type=5)
  - In 2026 [V], AI is "built-in" from Core upward and Agentforce lead-nurture and prospecting agents are add-ons ([pricing](https://www.salesforce.com/sales/pricing/)).
- **Duplicate management** [D unless marked]:
  - **Matching rules** define how records are compared. Standard matching rules exist for Account, Contact, and Lead, and custom rules can be built.
  - Each field uses a **matching method**: Exact, or a fuzzy method such as **Jaro-Winkler distance, Metaphone 3, Name Variant, Initials, Acronym, Kullback-Leibler distance, Syllable Alignment, Edit distance**, or Distance (for addresses).
  - Each field has a match threshold, and fields are combined with AND/OR logic.
  - Matching relies on **match keys** (a normalized index computed on save) to narrow candidates before fuzzy scoring.
  - **Duplicate rules** reference one or more matching rules. They choose **Allow** (with an alert and optional report) or **Block** on create or edit, and can be bypassed per profile or permission.
  - Limit: **5 active matching rules and 5 active duplicate rules per object**.
  - **Duplicate Jobs** scan the whole org; this is Performance/Unlimited only.
  - The Trailhead duplicate-management unit lists Exact, Initials, Jaro-Winkler, Metaphone 3 and Name Variant for first names, and Acronym, Exact and Kullback-Leibler for titles [V].
  - Sources: [Matching rule methods](https://help.salesforce.com/s/articleView?id=sf.matching_rules_matching_methods.htm&type=5); [Trailhead: Duplicate management](https://trailhead.salesforce.com/content/learn/modules/sales_admin_duplicate_management/sales_admin_duplicate_management_unit_2); [Duplicate rules](https://help.salesforce.com/s/articleView?id=sf.duplicate_rules_map_of_reference.htm&type=5)
- **Merge** [D]: merges up to **3 records** at a time for Accounts, Contacts, Leads (and Cases in newer releases). The user picks the master record and field values. Child records are re-parented, and the losing records go to the Recycle Bin. The Apex/API `merge` call has the same 3-record limit — [Merge duplicate leads](https://help.salesforce.com/s/articleView?id=sf.leads_merge.htm&type=5); [Apex merge](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/langCon_apex_dml_examples_merge.htm)
- **Lead conversion** [D]:
  - Conversion creates or attaches to an **Account**, creates or attaches to a **Contact**, and optionally creates an **Opportunity**. If Person Accounts are enabled, it can create a Person Account.
  - Standard lead fields map automatically. **Custom lead fields are mapped by the admin** ("Map Custom Lead Fields") to custom fields of a compatible type on Account, Contact, or Opportunity.
  - The converted lead is flagged `IsConverted` and becomes read-only. `ConvertedAccountId`, `ConvertedContactId` and `ConvertedOpportunityId` are stored.
  - The "Converted" lead status value(s) are configured in the Lead Status picklist.
  - API: `Database.convertLead(LeadConvert)`.
  - Sources: [Map custom lead fields](https://help.salesforce.com/s/articleView?id=sf.customize_mapleads.htm&type=5); [LeadConvert class](https://developer.salesforce.com/docs/atlas.en-us.apexref.meta/apexref/apex_dml_convertLead.htm)
- **Lead status / lifecycle** [D]: Lead Status is a picklist with "Converted" flags. **Path** gives stage guidance. **Sales Processes** (for opportunities) and **Lead Processes** constrain picklist values by record type — [Lead processes](https://help.salesforce.com/s/articleView?id=sf.customize_processes.htm&type=5)
- **Field History Tracking** [D]: up to **20 fields per object**. Data is retained **18 months** in the UI and **24 months** via API. Shield **Field Audit Trail** extends this to **60 fields per object and up to 10 years**, stored in a big-object `FieldHistoryArchive` — [Field history](https://help.salesforce.com/s/articleView?id=sf.tracking_field_history.htm&type=5); [Field Audit Trail](https://help.salesforce.com/s/articleView?id=sf.field_audit_trail.htm&type=5)
- **Nurturing** [D]: done in **Marketing Cloud Account Engagement (formerly Pardot)**, Marketing Cloud Growth/Advanced (built on Data Cloud/Data 360), or Starter Suite's built-in email marketing [V Starter claim: [pricing](https://www.salesforce.com/sales/pricing/)]. In 2026 there is also the Agentforce **Lead Nurture** agent as a paid add-on [V: [pricing](https://www.salesforce.com/sales/pricing/)].
- **Enrichment** [D]: **Data.com was retired** (Data.com Prospector/Clean retired in 2020–2021). Enrichment now comes from AppExchange (ZoomInfo, D&B Hoovers, and others) or Data Cloud/Data 360 — [Data.com retirement](https://help.salesforce.com/s/articleView?id=000338437&type=1)
- **Validation rules** [D]: a formula that evaluates to TRUE blocks the save and shows an error at the top of the page or on a field. They run after system validation and before-triggers in the order of execution — [Validation rules](https://help.salesforce.com/s/articleView?id=sf.fields_about_field_validation.htm&type=5)
- **Follow-ups** [D]: Tasks and Events relate to leads via `WhoId`. Sales Engagement cadences cover structured follow-ups (see D).

### Inferences
- [I] For a competitor, the minimal viable "Salesforce-equivalent" set is: a declarative ordered rule engine for assignment (first match wins, then a default owner); queues as group-owned records; a pluggable round-robin with capacity; match keys plus fuzzy scoring before save; and a mapping table for converting a lead to three objects.
- [I] The lack of native email-to-lead and round-robin is a frequent pain point that an SMB competitor can exploit.

### Gaps
- I could not verify exact current numeric limits this session: rule entries per assignment rule, active validation rules per object, Web-to-Lead's 500/day (long-standing), and Einstein Lead Scoring data thresholds.
- The internal algorithm details of Salesforce fuzzy matching (weights and scoring formulas) are not publicly documented beyond the method names and examples.

---

## B. Accounts and Contacts

### Takeaway
Accounts support self-referencing hierarchies (`ParentId`), Account Teams, Contacts to Multiple Accounts (the junction `AccountContactRelation`), and Person Accounts (B2C, irreversible). Contact Roles exist on opportunities, contracts, and cases. Topics serve as tags. List views and the Activity Timeline are standard.

### Cited Findings
- **Account hierarchy** [D]: a `ParentId` lookup that you can view in the "View Account Hierarchy" UI. A Lightning hierarchy column set is configurable — [Account hierarchy](https://help.salesforce.com/s/articleView?id=sf.account_hierarchy.htm&type=5). **The account hierarchy does not drive sharing; only role and territory hierarchies do** [V] — [architect.salesforce.com sharing](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Contacts to Multiple Accounts** [D]: when enabled, it creates `AccountContactRelation` records. The direct account is `IsDirect=true` and indirect relations carry Roles — [Contacts to Multiple Accounts](https://help.salesforce.com/s/articleView?id=sf.shared_contacts_overview.htm&type=5)
- **Person Accounts** [D]:
  - Each Person Account is an Account plus Contact pair presented as a single record (`IsPersonAccount`, `PersonContactId`, `__pc` fields).
  - Enabling is permanent and requires a record type.
  - Source: [Person Accounts](https://help.salesforce.com/s/articleView?id=sf.account_person.htm&type=5)
- **Account Teams** [D]: users with roles and access levels (Read or Read/Write for account, opportunity and case). Adding a member creates an AccountTeamMember plus an AccountShare (RowCause = Team). Default account teams are set per user. "One team per Account, Opportunity, or Case; creating a member creates a team record and a share record" [V] — [architect.salesforce.com sharing](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Contact Roles** [D]: `OpportunityContactRole` (with IsPrimary and Role picklist), `ContractContactRole`, `CaseContactRole` — [Contact Roles on opportunities](https://help.salesforce.com/s/articleView?id=sf.contactroles_def.htm&type=5)
- **Custom fields and objects** [D]: the per-object custom field limit is commonly Professional 100 / Enterprise 500 / Unlimited and Performance 800. Custom objects per org: Professional 50 / Enterprise 200 / Unlimited 2,000 — [Custom field allocations](https://help.salesforce.com/s/articleView?id=sf.custom_field_allocations.htm&type=5); [Salesforce app limits cheatsheet](https://developer.salesforce.com/docs/atlas.en-us.salesforce_app_limits_cheatsheet.meta/salesforce_app_limits_cheatsheet/salesforce_app_limits_overview.htm)
- **Tags / Topics** [D]: Topics (`Topic`, `TopicAssignment`) replaced personal and public tags in Lightning. They must be enabled per object — [Topics for objects](https://help.salesforce.com/s/articleView?id=sf.collab_topics_records_admin.htm&type=5)
- **List views and segmentation** [D]: filters by owner scope ("My", "All", queue), field filters with logic, sharing to groups, inline edit, Kanban and Split views, charts. SOQL-backed — [List views](https://help.salesforce.com/s/articleView?id=sf.customviews.htm&type=5)
- **Activity Timeline** [D]: a unified related-activity component (tasks, events, logged emails, calls, and EAC items) with "Upcoming & Overdue" and "Past Activities" sections — [Activity timeline](https://help.salesforce.com/s/articleView?id=sf.activity_timeline_parent.htm&type=5)
- **Implicit sharing on accounts** [V]: users who can see a child contact, opportunity, or case get Read on the parent account. Account owners get role-configured access to child contacts, opportunities, and cases. This does not apply to custom objects — [architect.salesforce.com sharing](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)

### Inferences
- [I] Person Accounts show Salesforce's B2C retrofit cost: a paired Account+Contact row. A competitor designing from scratch should model "Party" (person or organization) from the start.

### Gaps
- Current numeric caps for Core, Advanced, and Max could not be confirmed (see Q0 gap).

---

## C. Opportunities, Forecasting, and Pipeline

### Takeaway
Opportunities are driven by a **Stage picklist**. Each stage value carries a default **Probability** and **Forecast Category** (Pipeline / Best Case / Commit / Closed / Omitted). **Sales Processes** expose a subset of stages per **record type**. Other features:
- **Collaborative Forecasts**: forecast types by measure, hierarchy, adjustments, and quotas.
- **Pipeline Inspection**.
- **Opportunity Teams and Splits**.
- **Products, Price Books, and Schedules**.
- **Path**.

### Cited Findings
- **Stages, probability, forecast category** [D]: each `OpportunityStage` value has IsClosed, IsWon, DefaultProbability, and ForecastCategoryName. Users can override Probability (unless it is locked) — [Opportunity stage picklist](https://help.salesforce.com/s/articleView?id=sf.customize_oppstages.htm&type=5)
- **Multiple sales processes** [D]: a Sales Process is a subset of Stage values, assigned through record types, with page layouts per record type and profile — [Sales processes](https://help.salesforce.com/s/articleView?id=sf.customize_processes.htm&type=5)
- **Kanban** [D]: a list-view display mode grouped by a picklist (for example Stage) with drag-and-drop. It shows summarized amounts per column — [Kanban view](https://help.salesforce.com/s/articleView?id=sf.kanban_view.htm&type=5)
- **Opportunity history and stage duration** [D]: `OpportunityHistory` records Stage, Amount, Probability, CloseDate, and ForecastCategory changes automatically. "Stage Duration" and "Age" fields are available in Opportunity History reports and "Opportunities with Historical Trending" — [Opportunity history report](https://help.salesforce.com/s/articleView?id=sf.reports_opportunity_history.htm&type=5)
- **Collaborative Forecasts** [D]:
  - **Forecast types** are combinations of object and measure:
    - Opportunity Revenue or Quantity
    - Opportunity Splits
    - Product Families
    - Line-item Schedule (Product Schedule) Revenue
    - Custom measures (any currency field)
    - Territory-based forecasts (Enterprise Territory Management)
  - **Hierarchy**: the forecast **role hierarchy** (or the territory hierarchy) rolls up subordinates. "Forecast managers" are assigned per role.
  - **Adjustments**: manager and owner adjustments can be enabled. Manager adjustments sit on top of subordinates' adjustments.
  - **Quotas**: loaded via `ForecastingQuota` (API or Data Loader) per user or territory, per period and forecast type.
  - **Periods**: monthly or quarterly, with a configurable range.
  - Forecasts roll up opportunity data into `ForecastingItem` and `ForecastingFact`.
  - Source: [Collaborative Forecasts](https://help.salesforce.com/s/articleView?id=sf.forecasts3_intro.htm&type=5)
  - Pro Suite includes "forecasting" [V] — [pricing](https://www.salesforce.com/sales/pricing/)
- **Pipeline Inspection** [D]: a pipeline list with KPIs (Total, Closed, Commit, Best Case, Open), filters, and change highlights (amount and date changes over a week or month). Einstein deal insights are included with Einstein/Unlimited-level licensing — [Pipeline Inspection](https://help.salesforce.com/s/articleView?id=sf.pipeline_inspection_overview.htm&type=5)
- **Opportunity Teams and Splits** [D]:
  - Opportunity Team members carry roles and access (OpportunityTeamMember plus OpportunityShare).
  - **Opportunity Splits** come in two kinds. Revenue splits must total 100% of Amount. Overlay splits can total any percentage.
  - Custom split types can split any currency field.
  - Splits can feed forecasts.
  - Source: [Opportunity splits](https://help.salesforce.com/s/articleView?id=sf.teamselling_splits.htm&type=5)
- **Products / Price Books / Schedules** [D]:
  - `Product2` holds products. `Pricebook2` covers the Standard and custom price books. `PricebookEntry` stores a price per product, price book, and currency.
  - `OpportunityLineItem` stores line items. `OpportunityLineItemSchedule` holds **quantity and/or revenue schedules** (divide or repeat across installments).
  - Source: [Products and price books](https://help.salesforce.com/s/articleView?id=sf.products_def.htm&type=5); [Product schedules](https://help.salesforce.com/s/articleView?id=sf.products_schedules.htm&type=5)
- **Competitors** [D]: a standard `OpportunityCompetitor` related list (competitor name, strengths, weaknesses) — [OpportunityCompetitor object](https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_opportunitycompetitor.htm)
- **Won/Lost reasons** [D]: there is no standard "Loss Reason" field on Opportunity. Admins add custom picklists and enforce them with validation rules or Path key fields. **Unknown** whether 2026 releases add a standard field.
- **Path** [D]: configured per object, record type, and picklist field. Each stage gets **key fields** and "Guidance for Success" (rich text). Confetti on a chosen stage is optional — [Path](https://help.salesforce.com/s/articleView?id=sf.path_overview.htm&type=5)
- **Territory-based forecasting** [V for ETM mention]: "Enterprise Territory Management requires maintaining both role and territory hierarchies" — [architect.salesforce.com sharing](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)

### Inferences
- [I] The Stage → (Probability, ForecastCategory, IsWon, IsClosed) mapping is the canonical design to copy. Forecast rollups are materialized (ForecastingItem) rather than computed live.

### Gaps
- The current limit on active forecast types (historically 4, later raised) is not verified.
- The Pipeline Inspection edition gating under Core, Advanced, and Max is unverified.

---

## D. Activities and Sales Engagement

### Takeaway
Tasks and Events are polymorphic activities (`WhoId` points to a Lead or Contact; `WhatId` points to an Account, Opportunity, or custom object). They support recurrence, reminders, and shared activities (up to 50 contacts). The other pieces:
- **Einstein Activity Capture (EAC)** syncs Gmail or Exchange email and events. EAC data is stored outside standard records.
- **Outlook and Gmail integrations** handle manual logging.
- **Sales Engagement** (formerly High Velocity Sales) provides cadences and the work queue.
- **Meeting scheduling** is handled by Salesforce Scheduler and EAC "Send List of Available Times".

### Cited Findings
- **Tasks and Events** [D]:
  - The `Task` and `Event` objects (collectively Activity) carry WhoId and WhatId.
  - **Shared Activities** allow up to **50 contacts** per task or event (`TaskRelation` / `EventRelation`).
  - **Recurring tasks and events** use RecurrenceType and RecurrenceInterval. Lightning supports recurring events, and recurring tasks were added later.
  - **Reminders** use `IsReminderSet` and `ReminderDateTime`.
  - Activities are archived after 365 days (closed tasks, and events older than 365 days) for query purposes (`ALL ROWS`, IsArchived).
  - Sources: [Activities](https://help.salesforce.com/s/articleView?id=sf.activities.htm&type=5); [Shared activities](https://help.salesforce.com/s/articleView?id=sf.activities_shared_activities.htm&type=5); [Archived activities](https://help.salesforce.com/s/articleView?id=sf.activities_archived.htm&type=5)
- **Einstein Activity Capture** [D]:
  - Connects user mailboxes and calendars (Google Workspace or Microsoft Exchange/365).
  - Syncs contacts and events, and automatically associates emails and events to related records in the Activity Timeline.
  - **Captured emails are not stored as standard Task/EmailMessage records.** They live in a separate store and so are not reportable via standard reports, except through activity metrics or CRM Analytics.
  - Configuration profiles control sharing.
  - Source: [Einstein Activity Capture](https://help.salesforce.com/s/articleView?id=sf.aac_basics.htm&type=5)
  - Starter Suite lists "AI email, event and contact syncing" [V] ([pricing](https://www.salesforce.com/sales/pricing/)).
- **Outlook / Gmail integration** [D]: the "Outlook Integration" and "Gmail Integration" side panels (Inbox features) log emails and events manually to records as EmailMessage/Task — [Outlook and Gmail integrations](https://help.salesforce.com/s/articleView?id=sf.app_for_outlook_overview.htm&type=5)
- **Sales Engagement (cadences)** [D]:
  - A **Cadence** is a sequence of steps (call, email, custom, wait, LinkedIn) with branching on call outcomes and email engagement.
  - Targets are leads, contacts, or person accounts.
  - The **Work Queue** lists due steps.
  - **Email tracking** covers opens and clicks.
  - Sold as a paid add-on (or included in higher bundles).
  - Source: [Sales Engagement](https://help.salesforce.com/s/articleView?id=sf.hvs_intro.htm&type=5)
  - **Unknown**: its 2026 packaging (the 2026 pricing page does not list Sales Engagement) [V: absence on [pricing](https://www.salesforce.com/sales/pricing/)].
- **Meeting scheduling** [D]: EAC/Inbox "Insert Availability". **Salesforce Scheduler** (formerly Lightning Scheduler) is a paid add-on for appointment booking — [Salesforce Scheduler](https://help.salesforce.com/s/articleView?id=sf.ls_overview.htm&type=5)

### Inferences
- [I] A competitor storing synced emails as first-class reportable records would beat EAC's main weakness (no reporting).

### Gaps
- The EAC data retention period and storage location in 2026 (Data Cloud/Data 360 migration) were not verified.

---

## E. Communication channels

### Takeaway
Email is native. Lightning Email supports Classic, Lightning, and Enhanced templates. Mass email has per-org daily limits. **WhatsApp, SMS, and web chat** are Service Cloud **Messaging** channels (formerly Digital Engagement), sold as add-ons. WhatsApp requires a Meta WhatsApp Business Account (WABA) created **inside Salesforce's embedded setup flow**. Telephony works three ways: **Open CTI** (any vendor), **Service Cloud Voice** (Amazon Connect or partner telephony), or **Sales Dialer** (add-on). Bots are now **Agentforce agents**.

### Cited Findings
- **Email** [D]:
  - Lightning email composer.
  - Templates come in three kinds: Classic (Text/HTML/Custom/Visualforce), Lightning email templates (merge fields across objects), and Enhanced Folders.
  - **List Email** (Lightning mass email).
  - **Mass email daily limit per org to external addresses**: Professional 250? / **Enterprise 1,000 / Unlimited and Performance 5,000** (count of recipients).
  - The single-email API limit is 5,000 external addresses per day.
  - Email deliverability settings, bounce management, and Email Relay/DKIM are configurable.
  - Sources: [Email limits](https://help.salesforce.com/s/articleView?id=sf.limits_mass_email.htm&type=5); [Lightning email templates](https://help.salesforce.com/s/articleView?id=sf.email_templates_lightning_parent.htm&type=5)
- **Email tracking** [D]: "Enhanced Email" stores email as `EmailMessage`. HTML email tracking records first and last open (classic). Sales Engagement and Inbox add open and click tracking — [Enhanced Email](https://help.salesforce.com/s/articleView?id=sf.enhanced_email_overview.htm&type=5)
- **WhatsApp (Service Cloud Messaging, "enhanced WhatsApp channel")** [V]:
  - Messaging must be turned on.
  - **Each enhanced WhatsApp channel is linked to one WhatsApp Business Account (WABA)**. You create the channel in Setup → Messaging Settings → New Channel.
  - **Salesforce's embedded flow walks you through creating or selecting a Meta Business Account, WABA, and WhatsApp Business Profile, and through phone verification by SMS or voice**.
  - **A WABA created in Meta Business Manager outside the Salesforce flow cannot be used.**
  - Source: [Trailhead: WhatsApp for Service Cloud](https://trailhead.salesforce.com/content/learn/modules/whatsapp-for-service-cloud/get-started-with-whatsapp)
- **WhatsApp in Marketing Cloud Engagement** [V]: setup is separate. WABA creation and number registration use the MCE embedded signup only, a connection can be "pending" for up to 24h, and a phone number cannot be shared between business units — [Trailhead: Prepare for WhatsApp (MCE)](https://trailhead.salesforce.com/content/learn/modules/conversations-using-whatsapp-in-journey-builder/prepare-for-whatsapp)
- **Messaging licensing** [D]: Messaging for In-App and Web (formerly Embedded Chat), SMS, WhatsApp, Facebook Messenger, LINE, and Apple Messages for Business were sold under **Digital Engagement** as a paid Service Cloud add-on, with per-conversation or message-unit consumption. **Unknown**: exact 2026 SKU and price; not on the Sales pricing page [V absence].
- **SMS** [D]: available as a Messaging channel (Service), as Marketing Cloud MobileConnect, or via AppExchange. Sales users typically use Sales Engagement plus a partner, or Digital Engagement — [Messaging channels](https://help.salesforce.com/s/articleView?id=sf.livemessage_intro.htm&type=5)
- **Telephony** [D]:
  - **Open CTI** is a browser JavaScript API (`opencti`) that lets any telephony vendor embed a softphone in the utility bar, do click-to-dial, and log calls as Tasks. It is free; the vendor licenses separately ([Open CTI developer guide](https://developer.salesforce.com/docs/atlas.en-us.api_cti.meta/api_cti/sforce_api_cti_intro.htm)).
  - **Service Cloud Voice** comes in two forms: with **Amazon Connect** (Salesforce-provisioned or bring-your-own contact center) or with **Partner Telephony**. It offers real-time transcription, Omni-Channel routing, call recording, and VoiceCall records ([Service Cloud Voice](https://help.salesforce.com/s/articleView?id=sf.voice_about.htm&type=5)).
  - **Sales Dialer** (formerly Lightning Dialer) is a paid add-on with click-to-call, voicemail drop, call recording, and local presence ([Sales Dialer](https://help.salesforce.com/s/articleView?id=sf.voice_about_dialer.htm&type=5)).
- **Call recording and Conversation Insights** [D]: Einstein Conversation Insights (ECI) analyzes recorded calls and videos (Zoom, Webex, Teams, Dialer, Voice), producing transcripts, keyword mentions, and next steps. It is included in some editions and in Revenue Intelligence — [Einstein Conversation Insights](https://help.salesforce.com/s/articleView?id=sf.einstein_conversation_insights.htm&type=5). Revenue Intelligence costs from $220/user/mo [V] ([pricing](https://www.salesforce.com/sales/pricing/)).
- **Social** [D]: **Social Studio was retired (Nov 2022)**, and Social Customer Service was later retired. Facebook Messenger, Instagram, and similar channels are now Messaging channels — [Social Studio retirement](https://help.salesforce.com/s/articleView?id=000389217&type=1)
- **Chatbots** [D]: Einstein Bots were superseded by **Agentforce Service Agent** (for customer-facing chat or Messaging). Pricing is $2/conversation or Flex Credits [V pricing: [Agentforce pricing](https://www.salesforce.com/agentforce/pricing/)]. **Unknown**: the exact Einstein Bots end-of-life date.
- **Unified history** [D]: the Activity Timeline (Sales) and the Service Console's **Conversation/Interaction history** (MessagingSession and VoiceCall records linked to Case and Contact) give a unified view.

### Inferences
- [I] Salesforce Sales Cloud has no native WhatsApp or SMS for sales reps without the Service-side Messaging add-on or a partner app. This is a clear gap for SMB/emerging-market competitors (for example India and LATAM) where WhatsApp-first selling matters.
- [I] The "WABA must be created inside the vendor's embedded signup" rule reflects Meta's Embedded Signup / Tech Provider model, and a competitor would need to become a Meta Tech Provider or use a BSP.

### Gaps
- The current price of Digital Engagement / Messaging add-ons and the per-message pass-through of Meta fees are not verified.
- The exact mass-email limit for Professional/Pro Suite is not verified.

---

## F. Automation

### Takeaway
**Flow** is the single declarative automation engine. Its forms:
- record-triggered flows (before-save "fast field updates" and after-save, with **scheduled paths**)
- schedule-triggered flows
- platform-event-triggered flows
- autolaunched flows
- screen flows
- orchestrations
- approvals

**Workflow Rules and Process Builder are retired.** Apex triggers, Queueable, Batch, and Scheduled Apex cover pro-code. Every operation runs inside a deterministic **Order of Execution** under **per-transaction governor limits**.

### Cited Findings
- **Flow types** [D]: Record-Triggered (create, update, create-or-update, delete). **Before-save** runs before Apex before-triggers and can only update the triggering record, which makes it the fastest. **After-save** can access the record ID and other records, and can be **asynchronous** (Run Asynchronously path). **Scheduled paths** run an offset from a date field or trigger time. The other types are Schedule-Triggered (once, daily, or weekly over a record set), Platform Event–Triggered, Autolaunched (invoked from Apex, REST, or other flows), and Screen flows (UI) — [Flow types](https://help.salesforce.com/s/articleView?id=sf.flow_concepts_trigger.htm&type=5); [Scheduled paths](https://help.salesforce.com/s/articleView?id=sf.flow_concepts_trigger_scheduled_paths.htm&type=5)
- **Workflow Rules / Process Builder retirement** [D]: Salesforce announced end of support for Workflow Rules and Process Builder on **31 Dec 2025**. The "Migrate to Flow" tool converts them. Existing ones continue to run but are unsupported — [Migrate to Flow](https://help.salesforce.com/s/articleView?id=sf.migrate_to_flow_tool_considerations.htm&type=5). **Unknown**: any 2026 hard-disable date.
- **Approvals** [D]: there are two models. Classic **Approval Processes** use entry criteria, ordered steps, approvers (user, queue, manager field), record locking, and initial, final, and recall actions. **Flow Approval Orchestration** ("Approvals" in Flow Builder, built on orchestration stages and steps with an Approval Work Item) is the newer one — [Approval processes](https://help.salesforce.com/s/articleView?id=sf.what_are_approvals.htm&type=5); [Flow approval orchestration](https://help.salesforce.com/s/articleView?id=sf.flow_approvals.htm&type=5)
- **Escalation rules** (Cases) [D]: one active rule. Entries are ordered with first match wins. Escalation actions are time-based on business hours (reassign, notify) — [Escalation rules](https://help.salesforce.com/s/articleView?id=sf.rules_escalation.htm&type=5)
- **Outbound Messages** [D]: SOAP messages sent to an endpoint as a Workflow or Flow action. Retries run for up to 24 hours with exponential backoff — [Outbound messaging](https://developer.salesforce.com/docs/atlas.en-us.api.meta/api/sforce_api_om_outboundmessaging.htm)
- **Platform Events and Change Data Capture** [D]:
  - Platform Events are custom event definitions (`__e`), publish-after-commit or publish-immediately, and high-volume. Subscribers include Apex triggers, flows, the Pub/Sub API (gRPC), and the CometD Streaming API.
  - **CDC** publishes create, update, delete, and undelete change events for selected objects. Events are retained 72 hours with replay ID.
  - Default entity selection is limited (5 entities without the add-on).
  - Sources: [Platform Events Developer Guide](https://developer.salesforce.com/docs/atlas.en-us.platform_events.meta/platform_events/platform_events_intro.htm); [CDC Developer Guide](https://developer.salesforce.com/docs/atlas.en-us.change_data_capture.meta/change_data_capture/cdc_intro.htm)
- **Flow error handling** [D]:
  - **Fault connectors (fault paths)** run on element failure.
  - Unhandled failures roll back the transaction and send a "flow error" email to the admin or creator (configurable via Process Automation Settings).
  - The **Paused and Failed Flow Interviews** page in Setup lists paused interviews and, for failed interviews (where retained), allows resume or delete.
  - Scheduled-path failures can be retried.
  - Source: [Flow fault handling](https://help.salesforce.com/s/articleView?id=sf.flow_build_logic_fault.htm&type=5)
- **Order of Execution** [D], summarized:
  1. Load the original record and overwrite it with new values.
  2. System validation.
  3. **Before-save record-triggered flows**.
  4. **Before triggers**.
  5. System validation again, plus **custom validation rules**.
  6. **Duplicate rules**.
  7. Save (no commit).
  8. **After triggers**.
  9. **Assignment rules**, then auto-response rules, then (legacy) workflow rules, with field updates re-firing before and after update triggers once.
  10. Escalation rules.
  11. **After-save flows**.
  12. Entitlement rules.
  13. Roll-up summary and cross-object workflow on the parent (which re-runs the parent's save procedure).
  14. **Criteria-based sharing evaluation**.
  15. **Commit**.
  16. Post-commit logic: emails, async Apex, publish-after-commit platform events.
  - Source: [Triggers and Order of Execution](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_triggers_order_of_execution.htm)
- **Governor limits** [V for those found in search snippets of official docs]:
  - **100 SOQL queries sync / 200 async**, **50,000 rows retrieved**, **20 SOSL**, **10,000 ms CPU sync / 60,000 ms async**, **150 DML statements**, **10,000 DML rows**.
  - Certified managed packages get their own per-namespace limits, with a cross-namespace cumulative cap of 11×.
  - CPU time excludes DB time and callout waits.
  - Source: [Apex Execution Governors and Limits](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_gov_limits.htm)
  - [D] also from that page: heap is 6 MB sync / 12 MB async; 100 callouts per transaction; 120 s total callout time; 50 `@future` calls per transaction; **50 Queueable jobs enqueued per transaction** (1 from an async context); **250,000 async Apex executions per 24h or 200 × user licenses, whichever is greater**; **5 concurrent Batch Apex jobs** with a **100-job Flex Queue**, Batch scope up to 2,000 records (default 200), and up to 50 million records via QueryLocator; **100 scheduled Apex jobs**. Flows share these same per-transaction limits (flow elements count against SOQL and DML).
- **Architecture note on governors** [V]: "Governors limit CPU time, memory, query count, DML statements, math calculations, and outbound web service calls". Queries the optimizer considers too expensive throw runtime exceptions. Production deployment requires ≥75% Apex test coverage and runs as a single transaction that rolls back on failure — [architect.salesforce.com multitenant](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- **Async retries** [D]: Queueable supports `Finalizer` (Transaction Finalizers) for retry or logging. Platform-event Apex triggers can throw `EventBus.RetryableException` (up to 9 retries). CDC/Platform Event subscribers resume via replay ID — [Transaction Finalizers](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_transaction_finalizers.htm); [Retry event triggers](https://developer.salesforce.com/docs/atlas.en-us.platform_events.meta/platform_events/platform_events_subscribe_apex_refire.htm)
- **Bulk semantics** [V]: bulk operations default to **partial save** (failing rows roll back and the rest commit), with optional all-or-nothing — [architect.salesforce.com multitenant](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)

### Inferences
- [I] The blueprint lesson is a single transaction pipeline with a fixed, documented order of stages (validation → before hooks → save → after hooks → rules → rollups → sharing → commit → post-commit async). Per-tenant resource governors are enforced per transaction, not per request rate alone.

### Gaps
- Exact 2026 values for Flow-specific limits (for example 2,000 executed elements per interview was removed in Spring '23; current limits per transaction) and schedule-triggered flow limits were not verified.
- Platform Event daily publish and delivery allocations per edition were not verified.

---

## G. Marketing

### Takeaway
The **Campaign** object (with CampaignMember, hierarchy, and influence) is native to Sales Cloud. Real marketing automation is a **separate product**: Marketing Cloud Account Engagement (Pardot) for B2B, Marketing Cloud Next/Growth/Advanced (on Data 360), or Marketing Cloud Engagement. Starter Suite includes basic email marketing.

### Cited Findings
- **Campaigns** [D]:
  - `Campaign` has fields for Budgeted/Actual Cost, Expected Revenue, and Type. `CampaignMember` links a Lead or Contact with a member status configurable per campaign (Responded flag).
  - **Campaign Hierarchy** goes up to 5 levels, with rollup fields such as Total Leads in Hierarchy.
  - **Campaign Influence**: there is a Primary Campaign Source on Opportunity. **Customizable Campaign Influence** uses attribution models (first touch, last touch, even distribution, and custom models via API). Opportunity contact roles determine which campaigns influence.
  - ROI comes from the "Campaign ROI Analysis" report.
  - Sources: [Campaigns](https://help.salesforce.com/s/articleView?id=sf.campaigns_def.htm&type=5); [Customizable Campaign Influence](https://help.salesforce.com/s/articleView?id=sf.campaigns_influence_customizable.htm&type=5)
- **Starter Suite email marketing** [V]: "dynamic email marketing and analytics" — [pricing](https://www.salesforce.com/sales/pricing/)
- **Account Engagement (Pardot)** [D]: a separate product and tenant (business unit) connected via the "Salesforce connector" (v2). It provides forms, form handlers, landing pages, scoring and grading, Engagement Studio, and its own pricing tiers (Growth / Plus / Advanced / Premium) — [Account Engagement](https://help.salesforce.com/s/articleView?id=sf.pardot_overview.htm&type=5). **Unknown**: 2026 pricing (not fetched).

### Gaps
- Current Marketing Cloud and Account Engagement 2026 prices were not checked.

---

## H. Service (adjacent)

### Takeaway
Service features live in Service Cloud (Agentforce Service editions): Cases, Email-to-Case and Web-to-Case, assignment and escalation rules, **Entitlements and Milestones** (SLAs on business hours), Lightning Knowledge, Omni-Channel routing, Experience Cloud portals, and Feedback Management (Salesforce Surveys).

### Cited Findings
- **Entitlements and Milestones** [D]:
  - The objects are Entitlement, EntitlementProcess (a timeline of milestones), MilestoneType, and CaseMilestone.
  - Milestones have target times by business hours, with success, warning, and violation actions.
  - Requires Service Cloud.
  - Source: [Entitlement management](https://help.salesforce.com/s/articleView?id=sf.entitlements_overview.htm&type=5)
- **Knowledge** [D]: Lightning Knowledge uses the `Knowledge__kav` versioned article object with record types, data categories for visibility, and publishing workflow — [Lightning Knowledge](https://help.salesforce.com/s/articleView?id=sf.knowledge_whatis.htm&type=5)
- **Omni-Channel** [D]: queue-based or skills-based routing with agent capacity, presence statuses, and routing configurations. It works with Case, Lead, chat/Messaging, voice, and custom objects — [Omni-Channel](https://help.salesforce.com/s/articleView?id=sf.omnichannel_intro.htm&type=5)
- **Experience Cloud** [D]: customer, partner, and help-center sites built with templates (LWR/Aura) and external licenses (Customer Community, Customer Community Plus, Partner Community). PRM is sold from $10/login/mo [V] ([pricing](https://www.salesforce.com/sales/pricing/)) — [Experience Cloud](https://help.salesforce.com/s/articleView?id=sf.networks_overview.htm&type=5)
- **Feedback Management** [D]: Salesforce Surveys. Every org gets a limited free number of survey responses. The "Feedback Management – Starter/Growth" add-ons expand this — [Salesforce Surveys](https://help.salesforce.com/s/articleView?id=sf.surveys_intro.htm&type=5)

### Gaps
- The current Service edition matrix (Core, Advanced, and Max for Service) was not fetched.

---

## I. Reporting and Analytics

### Takeaway
Native reports are built on **report types**: standard types, or **custom report types** that define a primary object plus up to 3 related objects with "with/with-or-without" joins. There are four formats: tabular, summary, matrix, and joined. Lightning shows up to **2,000 rows** on screen. Dashboards support dynamic running users. History is covered by reporting snapshots and historical trend reporting. Advanced analytics is CRM Analytics, Tableau, or Tableau Next (bundled from Core in 2026), plus Data 360.

### Cited Findings
- **Report types** [D]: custom report types join a primary object with up to **3 child levels** (4 objects total) via lookup or master-detail relationships, using inner ("with") or outer ("with or without") semantics. Fields can be added via lookup up to 1,000 fields — [Custom report types](https://help.salesforce.com/s/articleView?id=sf.reports_defining_report_types.htm&type=5)
- **Formats** [D]: Tabular, Summary (row groupings), Matrix (row and column groupings), and Joined (up to **5 blocks** from different report types). Lightning report runs show up to **2,000 rows**; use export or printable view for more. Row-level formulas (1 per report) and summary formulas are supported — [Report formats](https://help.salesforce.com/s/articleView?id=sf.reports_changing_format.htm&type=5); [Report limits](https://help.salesforce.com/s/articleView?id=sf.reports_limits.htm&type=5)
- **Filters** [D]: field filters with logic, **cross filters** (WITH or WITHOUT a related object, up to 3), and the row limit filter. Bucket fields are supported — [Cross filters](https://help.salesforce.com/s/articleView?id=sf.reports_cross_filters.htm&type=5)
- **Dashboards** [D]: up to **20 components** per dashboard (raised from 20 to 25? unverified). The **running user** may be fixed or dynamic ("view as the logged-in user"). Dynamic dashboards are limited per edition (historically **Enterprise 5, Unlimited/Performance 10, Developer 3**) — [Dynamic dashboards](https://help.salesforce.com/s/articleView?id=sf.dashboards_dynamic_intro.htm&type=5)
- **Reporting snapshots** [D]: a scheduled copy of a source tabular or summary report into a custom object, up to **2,000 rows per run** — [Reporting snapshots](https://help.salesforce.com/s/articleView?id=sf.data_about_analytic_snap.htm&type=5)
- **Historical trend reporting** [D]: available for Opportunities, Cases, Forecasting Items, and up to 3 custom objects. Up to **8 fields** per object. Data covers the previous **3 months** plus the current month, with up to 5 snapshot dates per report — [Historical trend reporting](https://help.salesforce.com/s/articleView?id=sf.reports_historical_concepts.htm&type=5)
- **Scheduled reports and subscriptions** [D]: report subscriptions (Lightning) with conditions. Per-user limits apply — [Subscribe to reports](https://help.salesforce.com/s/articleView?id=sf.reports_subscribe_lex.htm&type=5)
- **CRM Analytics / Tableau / Tableau Next** [V for bundling]: Tableau Next is bundled in Core, Advanced, and Max — [pricing](https://www.salesforce.com/sales/pricing/); [news](https://www.salesforce.com/news/stories/salesforce-simplifies-editions-2026/). CRM Analytics (formerly Tableau CRM / Einstein Analytics) is a separate licensed product [D] — [CRM Analytics](https://help.salesforce.com/s/articleView?id=sf.bi_whatis.htm&type=5)

### Inferences
- [I] The 2,000-row display cap and report types' fixed join depth are deliberate guards for multi-tenant query cost. A competitor offering unlimited ad-hoc joins needs its own query governors.

### Gaps
- 2026 values for dashboard component and dynamic dashboard limits under Core, Advanced, and Max were not verified.

---

## J. Security and Sharing Model (industry reference)

### Takeaway
There are three layers:
1. **Who can do what**: object and field permissions via **profiles, permission sets, and permission set groups**.
2. **Which records**: **OWD baseline**, then widened by the **role hierarchy, sharing rules, teams, territories, manual shares, Apex managed shares, and implicit sharing**, then narrowed by **restriction rules**.
3. **Platform controls**: MFA, SSO, session settings, audit trails, and Shield.

Effective access is the **union** of all grants, then filtered by restriction rules.

### Cited Findings
- **Permissions** [V]: profiles and permission sets control object-level (CRUD) and field-level security. **"View All" / "Modify All" bypass sharing**. Salesforce recommends permission sets and permission set groups over profiles — [architect.salesforce.com sharing](https://architect.salesforce.com/fundamentals/platform-sharing-architecture). [D] Permission Set Groups bundle permission sets and support **muting permission sets**. Salesforce announced and then **walked back** a planned "end of permissions on profiles" (originally Spring '26); **unknown** current status — [Permission set groups](https://help.salesforce.com/s/articleView?id=sf.perm_set_groups.htm&type=5)
- **Ownership** [V]: every record has one owner, either a user or a **queue** — [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Organization-Wide Defaults** [V]:
  - OWD sets the baseline (Private, Public Read Only, Public Read/Write, and Controlled by Parent [D]).
  - Salesforce recommends starting restrictive.
  - **Changing OWD triggers sharing recalculation**, which can take a long time at volume.
  - For custom objects, **"Grant Access Using Hierarchies"** (default on) can be unchecked.
  - Source: [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
  - [D] There are separate **external OWDs** for portal and community users.
- **Role hierarchy** [V]:
  - Managers inherit subordinates' access for standard objects regardless of OWD. **Peers in the same role do not automatically see each other's data.**
  - Limits: **5,000 roles** (orgs created Spring '21 or later; 500 for older orgs, raisable).
  - Best practice: ≤ **25,000 internal roles, 100,000 external roles, ≤10 levels of branching**.
  - Roles should model data access, not the org chart.
  - Source: [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Public groups** [V]: groups hold users, roles, roles-and-subordinates, territories, portal users, and other groups. Membership alone grants nothing. Nesting goes up to **5 levels**, with a best-practice cap of **100,000 public groups** — [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Sharing rules** [V]: **owner-based: 300 per object**; **criteria-based: 50 per object** (shared with guest-user rules). Guest-user sharing rules grant unauthenticated access "immediately" — [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Manual sharing** [V]: by the owner or admin, Read or Read/Write per record. Shares are **removed on owner change** unless "Keep manual shares when transferring records" is enabled — [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Apex managed sharing** [V]: programmatic shares with **custom sharing reasons** (RowCause), for external access systems, very large volumes, or custom-object teams — [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture). [D] Rows are inserted into `<Object>__Share` with `RowCause = <custom reason>`. They survive owner change and are recalculated via an Apex sharing recalculation class — [Apex managed sharing](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_bulk_sharing_creating_with_apex.htm)
- **Teams** [V]: one team per Account, Opportunity, or Case. Each member creates a team record and a share record — [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Enterprise Territory Management** [V/D]:
  - It runs alongside the role hierarchy, with both maintained [V].
  - [D] The model is Territory2Model (planning, active, and archived states; one active at a time) containing Territory2 records, with Territory2Type priority. Assignment rules (`ObjectTerritory2AssignmentRule`) put accounts into territories. Users are assigned via `UserTerritory2Association`, and account access is granted through territory groups.
  - Opportunity territory assignment uses an Apex filter.
  - Source: [Enterprise Territory Management](https://help.salesforce.com/s/articleView?id=sf.tm2_intro.htm&type=5)
- **Restriction rules** [V]:
  - They filter already-granted access down. They apply to **custom objects, external objects, contracts, events, quotes, tasks, time sheets, and time sheet entries**.
  - Limit: **2 active per object (Enterprise and Developer), 5 (Performance and Unlimited)**.
  - They apply in list views, lookups, related lists, reports, search, SOQL, and SOSL.
  - Source: [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
  - [D] **Scoping rules** set default (not security) visibility filters — [Scoping rules](https://help.salesforce.com/s/articleView?id=sf.security_scoping_rule_overview.htm&type=5)
- **Implicit sharing** [V]: automatic and not configurable. **Parent implicit**: access to a child (contact, opportunity, or case) gives Read on the account. **Child implicit**: the account owner's role setting gives View, Edit, or None on children. It does not apply to custom objects — [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Access computation** [V]: "Access is the union of OWD, role hierarchy, sharing rules, teams, territories, manual shares, and Apex shares, then filtered by any restriction rules." Recalculation is triggered by role or territory hierarchy changes, group changes, sharing rules, user role changes, team membership, and owner changes. **Deferred sharing calculations** can be enabled via Support for bulk changes — [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Skew thresholds** [V]:
  - **Ownership skew**: keep owners to about 10,000 records. Users owning more than 10,000 records should have no role, or a role at the top of its own branch.
  - **Data (parent-child) skew**: degradation begins around 1:10,000.
  - Take extra care above **2M accounts** with teams or ETM.
  - Source: [sharing arch](https://architect.salesforce.com/fundamentals/platform-sharing-architecture)
- **Field-level security** [D]: per field, Read and Edit, via profiles and permission sets. It is enforced in UI and API, and in Apex when using `WITH SECURITY_ENFORCED` / `WITH USER_MODE` / `Security.stripInaccessible` — [Enforcing FLS in Apex](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_classes_with_security_enforced.htm)
- **Shield** [D]: a paid add-on bundle.
  - **Platform Encryption**: AES-256, probabilistic or deterministic schemes, tenant secrets, BYOK, and Cache-Only Keys.
  - **Event Monitoring**: EventLogFile (daily or hourly) plus Real-Time Event Monitoring and Transaction Security Policies.
  - **Field Audit Trail**: 60 fields, up to 10 years.
  - **Data Detect**.
  - Sources: [Shield Platform Encryption](https://help.salesforce.com/s/articleView?id=sf.security_pe_overview.htm&type=5); [Event Monitoring](https://help.salesforce.com/s/articleView?id=sf.event_monitoring_intro.htm&type=5)
  - 2026: **Advanced edition bundles "enhanced security … Data Detect, and Security Center"** [V] ([pricing](https://www.salesforce.com/sales/pricing/)). **Unknown** whether full Shield is included in Advanced or Max.
- **Setup Audit Trail** [D]: the last **180 days** of setup changes, downloadable. **Login History**: the last **6 months**, downloadable (UI shows 20,000 records) — [Setup Audit Trail](https://help.salesforce.com/s/articleView?id=sf.admin_monitorsetup.htm&type=5); [Login History](https://help.salesforce.com/s/articleView?id=sf.users_login_history.htm&type=5)
- **Session settings / MFA / SSO** [D]:
  - Session timeout, IP restrictions (on the profile), login hours, and Session Security Levels (High Assurance via step-up MFA).
  - **MFA is contractually required for UI logins (since Feb 2022)** and auto-enabled.
  - SSO via **SAML 2.0** or **OpenID Connect** (Auth. Providers), My Domain, delegated authentication, and Salesforce acting as an IdP.
  - Sources: [MFA requirement](https://help.salesforce.com/s/articleView?id=000388806&type=1); [SSO](https://help.salesforce.com/s/articleView?id=sf.sso_about.htm&type=5)

### Inferences
- [I] The minimal reference model to copy is OWD per object → role hierarchy (with a "grant via hierarchy" flag per object) → rule-based shares to groups → per-record explicit shares tagged with a reason code → teams. Implicit parent/child propagation applies, and deny-style "restriction rules" act as a post-filter.

### Gaps
- The exact `RowCause` enumerations and full list of external OWD settings were not re-fetched.
- Shield's 2026 packaging is unclear.

---

## J2. How record access is stored and computed internally (published internals)

### Takeaway
Salesforce documents three table families:
- **object record tables**
- **object sharing tables**: `<Object>Share` and `<Custom>__Share`, one row per grant to a user or **group**
- **group maintenance tables**: precomputed group, role, and territory membership, which the multitenant paper names `Groups`, `Members`, `GroupBlowout`, and `CustomShare`

A query is allowed if the record exists and either the share table or the group maintenance tables grant access. Grants go to groups, not individual users, so share tables stay small. The query optimizer uses these security tables to pick plans.

### Cited Findings
- **Three table kinds** [V via search snippet of official docs]: "Object Sharing tables store access grants to individuals and groups, while Group Maintenance tables store the list of users or groups that belong to each group." Access requires that the record exists and that the sharing table or group maintenance tables grant access to the querying user — [Record Access Under the Hood: Database architecture](https://developer.salesforce.com/docs/platform/salesforce-record-access-under-the-hood/guide/uth-arch.html); [Group Maintenance Tables](https://developer.salesforce.com/docs/platform/salesforce-record-access-under-the-hood/guide/uth-groups.html); [PDF](https://resources.docs.salesforce.com/264/latest/en-us/sfdc/pdf/salesforce_record_access_under_the_hood.pdf)
- **Share to groups, not users** [V via search snippet]:
  - When a record is shared to a group, Salesforce writes **one share row for the group**, not one per member.
  - Enterprise orgs already have "hundreds of millions" of share rows.
  - The sharing system **locks group membership tables briefly** during updates to keep access consistent.
  - Sources: [Developers Blog: Group membership sharing for peak performance (2013)](https://developer.salesforce.com/blogs/engineering/2013/01/salesforce-group-membership-sharing-for-peak-performance); [Designing Record Access for Enterprise Scale](https://developer.salesforce.com/docs/atlas.en-us.draes.meta/draes/draes_object_relationships.htm)
- **Security tables used by the optimizer** [V]: the query optimizer maintains tenant-, group-, and user-level statistics and consults **"Groups, Members, GroupBlowout, and CustomShare"** tables in **pre-queries**. It then picks a plan based on user visibility × filter selectivity:
  - low visibility and low selectivity → nested loops over a view of visible rows
  - high visibility and low selectivity → ordered hash join driven by MT_Data
  - high selectivity → the filter's index
  - Source: [architect.salesforce.com: Platform Multitenant Architecture](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- **Share row anatomy** [D]: `AccountShare`, `OpportunityShare`, `CaseShare`, `LeadShare`, and `<Custom>__Share` hold ParentId/RecordId, UserOrGroupId, AccessLevel (Read/Edit/All), and **RowCause** (Owner, Manual, Rule, Team, Territory, ImplicitChild/ImplicitParent, or a custom Apex reason). Group-type rows in `Group` (Regular, Role, RoleAndSubordinates, Territory, Queue, and others) and `GroupMember` are exposed via API — [Share objects](https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_associated_objects_share.htm); [Group object](https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_group.htm)

### Inferences
- [I] The design pattern is a materialized, flattened group membership table (a "blowout" or transitive closure of nested groups and roles) joined to compact per-record share rows. The expensive work happens on membership change (recalculation), not at query time. The skew thresholds above are the cost of this design.

### Gaps
- Internal column-level schemas of GroupBlowout and the actual recalculation algorithms are not published in detail.

---

## K. Extensibility and APIs

### Takeaway
Everything is metadata:
- custom objects and fields (lookup, master-detail, formula, roll-up summary)
- Lightning App Builder and Dynamic Forms/Actions
- validation rules, Apex, and LWC
- deployment via the Metadata API, SFDX/DevOps Center, and sandboxes

Many APIs are exposed: REST, SOAP, Bulk 2.0, Composite, GraphQL, Pub/Sub, Streaming, Metadata, and Tooling. A **daily, rolling 24h API request quota** is set per edition plus per-license.

### Cited Findings
- **Daily API request limit** [V]:
  - **Enterprise**: 100,000 + (licenses × calls per license type) + purchased add-ons. That is **1,000 per Salesforce license**; for example, 15 licenses gives 115,000.
  - **Unlimited/Performance**: 5,000 per Salesforce license, according to a third-party guide [V-third-party; consistent with older official docs].
  - **Developer Edition**: 15,000 fixed.
  - The window is a **rolling 24-hour period**.
  - Additional capacity is sold as a "10,000 per day" SKU.
  - Sources: [API Request Limits and Allocations](https://developer.salesforce.com/docs/platform/salesforce-app-limits-cheatsheet/guide/salesforce-app-limits-platform-api.html); [REST Limits resource](https://developer.salesforce.com/docs/platform/api-rest/guide/resources-limits.html)
  - Conflict note: an older mirrored doc lists Enterprise as "15,000 + 1,000/license". It is outdated.
- **Professional/Pro Suite API** [D]: API access was historically not included in Professional (it was a paid add-on). **Unknown** for Pro Suite 2026.
- **APIs** [D]:
  - **REST** (sObjects, query, search)
  - **SOAP** (Enterprise/Partner WSDL)
  - **Bulk API 2.0** (asynchronous CSV ingest and query jobs; the system splits jobs into batches)
  - **Composite** (up to 25 subrequests; **sObject Collections** for 200 records; **Composite Graph** up to 500 nodes)
  - **GraphQL API** (built on UI API; respects FLS and sharing)
  - **UI API**
  - **Streaming API** (CometD: PushTopic, Generic, Platform Event, CDC)
  - **Pub/Sub API** (gRPC/HTTP2 with Avro payloads)
  - **Metadata API** (deploy and retrieve zip packages)
  - **Tooling API**
  - Sources: [REST API guide](https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/intro_rest.htm); [Bulk API 2.0](https://developer.salesforce.com/docs/atlas.en-us.api_asynch.meta/api_asynch/bulk_api_2_0.htm); [GraphQL API](https://developer.salesforce.com/docs/platform/graphql/guide/graphql-about.html); [Pub/Sub API](https://developer.salesforce.com/docs/platform/pub-sub-api/overview)
- **Field types and logic** [D]:
  - **Formula fields** are computed at read time (compiled to SQL, with a 5,000-character / compile-size limit).
  - **Roll-up summary fields** (COUNT, SUM, MIN, MAX) work on master-detail only, with **25 per object by default (up to 40)**.
  - Master-detail gives cascade delete and inherited sharing. Lookups can be required, set-null, or restricted.
  - Sources: [Roll-up summary](https://help.salesforce.com/s/articleView?id=sf.fields_about_roll_up_summary_fields.htm&type=5); [Formula limits](https://help.salesforce.com/s/articleView?id=sf.formula_field_limits.htm&type=5)
  - [V] Roll-ups "calculate in the background" during schema changes, and changing a field type uses a new flex slot plus a bulk copy ([architect multitenant](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)).
- **UI customization** [D]: page layouts (per profile and record type), **Lightning App Builder** (record pages assigned by app, record type, and profile; component visibility rules), **Dynamic Forms** (field sections placed on the record page with visibility rules), Dynamic Actions, Quick Actions, custom buttons and links, and the utility bar — [Dynamic Forms](https://help.salesforce.com/s/articleView?id=sf.dynamic_forms_overview.htm&type=5)
- **Pro-code** [D]: Apex (a Java-like language, multitenant-governed, compiled to metadata [V: "Compiled code is stored as metadata in the UDD", [architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)]); **Lightning Web Components**; Visualforce (legacy).
- **Connected Apps / External Client Apps** [D]: OAuth 2.0 flows (web server/PKCE, JWT bearer, client credentials, device, refresh token), scopes, IP relaxation, and admin pre-authorization. **External Client Apps** are the newer packaging model — [Connected apps](https://help.salesforce.com/s/articleView?id=sf.connected_app_overview.htm&type=5)
- **AppExchange / AgentExchange** [V]: Pro Suite includes "AgentExchange access" — [pricing](https://www.salesforce.com/sales/pricing/). [D] There are managed packages (1GP/2GP) with namespaces and their own governor-limit allotments [V: per-namespace limits in [Apex limits](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_gov_limits.htm)].
- **Sandboxes and DevOps** [D]:
  - **Developer** sandbox: 200 MB, refresh every 1 day.
  - **Developer Pro**: 1 GB, refresh every 1 day.
  - **Partial Copy**: 5 GB, template-based sample of up to 10,000 records per object, refresh every 5 days.
  - **Full**: refresh every 29 days.
  - Enterprise includes 25 Developer and 1 Partial Copy sandbox; Unlimited includes Full as well.
  - **DevOps Center** (Git-based pipeline UI) and Salesforce CLI / Source tracking. Scratch orgs via Dev Hub.
  - Sources: [Sandbox types](https://help.salesforce.com/s/articleView?id=sf.data_sandbox_environments.htm&type=5); [DevOps Center](https://help.salesforce.com/s/articleView?id=sf.devops_center_overview.htm&type=5)
  - 2026: Developer Pro sandboxes are an add-on "available for purchase" [V] ([pricing](https://www.salesforce.com/sales/pricing/)).
- **Storage** [D]: Enterprise and Unlimited data storage is 10 GB plus 20 MB per user; file storage is 10 GB plus 2 GB per user. Most records count as ~2 KB — [Data and file storage allocations](https://help.salesforce.com/s/articleView?id=sf.overview_storage.htm&type=5). Advanced has "expanded data capacity" (amount unknown) [V] ([pricing](https://www.salesforce.com/sales/pricing/)).

### Inferences
- [I] A competitor needs per-tenant rolling-window API quotas scaled by seat count. Salesforce's "base + per-license" formula is a good template.

### Gaps
- Current Bulk API 2.0 daily record limits, Composite and GraphQL limits, and Pub/Sub event allocations per edition were not verified.

---

## L. AI: Einstein and Agentforce

### Takeaway
Predictive Einstein features (lead, opportunity, and activity scoring; forecasting; Conversation Insights) have been joined by generative and agentic AI, which Salesforce branded **Agentforce** in 2024–2026. In 2026, Agentforce is bundled in every Core, Advanced, and Max edition. Usage is metered in Flex Credits, with per-user add-ons for unmetered use. Sales agents include SDR/prospecting, lead nurture, and sales coaching. The **Einstein Trust Layer** handles grounding, masking, and audit.

### Cited Findings
- **Bundling and pricing** [V]: see Q0. Key points: $150/user add-on; Flex Credits at $0.10/action; $2/conversation; **Max includes "Agentforce for Sales and Agentforce Coworker"**; Lead Nurture and Prospecting agents are available for purchase — [pricing](https://www.salesforce.com/sales/pricing/); [Agentforce pricing](https://www.salesforce.com/agentforce/pricing/)
- **Free tier** [V]: Salesforce Foundations ($0) includes Agentforce Builder, Prompt Builder, Agent Script, Coworker, and Agentforce Vibes — [Agentforce pricing](https://www.salesforce.com/agentforce/pricing/)
- **Sales agents** [D]: **Agentforce Sales Development (SDR) agent** nurtures inbound leads autonomously via email and answers questions grounded in CRM data. **Agentforce Sales Coach** role-plays deals with sellers. **Opportunity Management / pipeline agents** also exist — [Agentforce for Sales](https://help.salesforce.com/s/articleView?id=ai.agentforce_sales.htm&type=5). **Unknown**: exact 2026 names (the pricing page uses "Lead Nurture" and "Prospecting" [V]).
- **Predictive Einstein** [D]: Einstein Opportunity Scoring, Einstein Lead Scoring, Einstein Forecasting (now deprecated in favor of Pipeline Inspection insights? unverified), Einstein Activity Capture insights, and Einstein Conversation Insights — [Sales Cloud Einstein](https://help.salesforce.com/s/articleView?id=sf.einstein_sales_overview.htm&type=5)
- **Einstein Trust Layer** [D]: secure data retrieval and **dynamic grounding** (respects sharing and FLS), **data masking** of PII before an LLM call, **zero data retention** agreements with LLM providers, **toxicity detection**, and an **audit trail** (stored in Data Cloud/Data 360) — [Einstein Trust Layer](https://help.salesforce.com/s/articleView?id=ai.generative_ai_trust_layer.htm&type=5)

### Inferences
- [I] The 2026 pricing shows that AI is becoming table stakes in the base seat price. A competitor must decide early between bundled metered credits and per-seat AI.

### Gaps
- Model providers, credit consumption by agent type beyond "20 credits per action", and SDR agent limits were not verified.

---

## M. Other capabilities

### Takeaway
Native Sales Cloud covers products, price books, **Quotes** (with PDF templates), **Orders**, **Contracts**, Files, multi-currency (plus Advanced Currency Management), Translation Workbench, mobile (with Briefcase offline), and Enterprise Territory Management. The following are separate products or add-ons:
- **CPQ / Revenue Cloud**: Revenue Cloud from $200/user/mo.
- **Billing and invoicing**: Revenue Cloud Billing.
- **E-signature**: AppExchange.
- **PRM**: Experience Cloud, from $10/login/mo.
- **Backup & Recover**: bundled in Advanced and Max.
- **Maps, Spiff, and Sales Planning**: bundled in Max.

### Cited Findings
- **Quotes** [D]: the `Quote` and `QuoteLineItem` objects are synced to one opportunity at a time (`SyncedQuoteId`). A **Quote template** generates a PDF (`QuoteDocument`) and can email it — [Quotes](https://help.salesforce.com/s/articleView?id=sf.quotes_overview.htm&type=5). Pro Suite includes "sales quoting" [V] ([pricing](https://www.salesforce.com/sales/pricing/)).
- **Orders and Contracts** [D]: `Order` and `OrderItem` (activated or draft, tied to a contract and price book) and `Contract` (status, term, activation, ContractContactRole) — [Orders](https://help.salesforce.com/s/articleView?id=sf.order_overview.htm&type=5); [Contracts](https://help.salesforce.com/s/articleView?id=sf.contracts_def.htm&type=5)
- **CPQ / Revenue Cloud** [V price; D details]:
  - Revenue Cloud costs from **$200/user/mo** [V] ([pricing](https://www.salesforce.com/sales/pricing/)).
  - [D] The legacy **Salesforce CPQ** (SteelBrick managed package) has been put on end-of-sale for new customers in favor of **Revenue Cloud (Revenue Lifecycle Management)**, which is built natively on core with Product Catalog Management, Salesforce Pricing, Configurator, Quote/Order Management, Dynamic Revenue Orchestrator, and **Billing** (invoices, payments, credit memos).
  - Source: [Revenue Cloud](https://help.salesforce.com/s/articleView?id=ind.revenue_lifecycle_management_overview.htm&type=5)
  - **Unknown**: exact CPQ end-of-sale date.
- **Files** [D]: Salesforce Files (ContentDocument, ContentVersion, ContentDocumentLink for sharing to records and users). File size up to 2 GB. File storage allocation per edition (see K) — [Files](https://help.salesforce.com/s/articleView?id=sf.collab_files_overview.htm&type=5)
- **E-signature** [D]: no native e-signature in Sales Cloud. AppExchange apps such as DocuSign eSignature for Salesforce and Adobe Acrobat Sign are used. **Unknown**: whether 2026 Revenue Cloud includes a native signature step.
- **Multi-currency** [D]:
  - Enabling it is irreversible, and changes are made through Support or Setup.
  - `CurrencyIsoCode` is on each record, the corporate currency is set, and `CurrencyType` holds static rates.
  - **Advanced Currency Management** adds dated exchange rates (`DatedConversionRate`), applied to **Opportunities, Opportunity Products, Opportunity Product Schedules, Campaign Opportunity fields, and reports on them**. It is not applied to other objects, and roll-up summaries between objects in different currencies don't use dated rates.
  - Sources: [Multiple currencies](https://help.salesforce.com/s/articleView?id=sf.admin_currency.htm&type=5); [Advanced Currency Management](https://help.salesforce.com/s/articleView?id=sf.administration_about_advanced_currency_management.htm&type=5)
- **Multi-language** [D]: Translation Workbench translates labels, picklists, and metadata. Data translation is limited (Knowledge supports multilingual articles). Each user has a language and locale — [Translation Workbench](https://help.salesforce.com/s/articleView?id=sf.workbench_overview.htm&type=5). [V] The search index uses a "case-folding algorithm" for multilingual search ([architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)).
- **Mobile and offline** [D]: the Salesforce mobile app (iOS and Android) renders Lightning record pages, quick actions, and LWC. **Briefcase Builder** defines record sets for offline priming (Enterprise and above) — [Briefcase Builder](https://help.salesforce.com/s/articleView?id=sf.briefcase_builder_overview.htm&type=5)
- **Data migration** [D]: Data Import Wizard, Data Loader, Bulk API 2.0, MuleSoft, and partner ETL (see A and K).
- **Backup & Recover** [V]: bundled in **Advanced** along with Archive, Data Detect, and Security Center — [pricing](https://www.salesforce.com/sales/pricing/). [D] Otherwise it is a paid add-on (Own/Backup & Recover) — [Backup and Recover](https://help.salesforce.com/s/articleView?id=sf.backup_recover_overview.htm&type=5)
- **Recycle Bin** [V]: deleted rows are flagged `IsDeleted` and are restorable for **15 days**. Master-detail deletes cascade, while lookup deletes null out keys and restore them on undelete — [architect multitenant](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- **Hyperforce and data residency** [V]:
  - Hyperforce runs on public cloud (AWS regions), with an expanding country list.
  - The **EU Operating Zone** keeps EU data and operations in the EU.
  - Encryption at rest and in transit, Zero Trust, and least privilege.
  - Multiple availability zones.
  - Blue/green releases with "maintenance limited to about one minute a year".
  - Source: [architect.salesforce.com multitenant](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- **Max-only bundles** [V]: Salesforce Maps, Spiff (commissions), Sales Planning, and Sales Programs — [pricing](https://www.salesforce.com/sales/pricing/)

### Gaps
- Not verified: the CPQ end-of-sale date, Revenue Cloud Billing pricing, and whether the Briefcase offline record limit (about 50,000 records per briefcase) still applies.

---

## ARCH. Salesforce's published multitenant architecture

### Takeaway
Salesforce describes the platform this way:
- A **metadata-driven kernel**: one shared database and **single schema** for all tenants. Creating an object or field never runs DDL.
- **Universal Data Dictionary**: `MT_Objects`, `MT_Fields` (with `FieldNum` mapping a field to a flex slot).
- **One generic data table**: `MT_Data`, with GUID, OrgID, ObjID, Name, Value0…ValueN variable-length string "flex columns" in canonical format, audit columns, and IsDeleted.
- **`MT_Clob`** for long text.
- **Synchronously maintained typed pivot tables** for indexing and integrity: `MT_Indexes`, `MT_Unique_Indexes`, `MT_Fallback_Indexes`, `MT_Name_Denorm`, `MT_Relationships`.
- **Everything physically partitioned by OrgID**, with partition pruning.
- A **multitenant-aware query optimizer** that uses tenant, group, and user statistics and sharing tables.
- A separate per-org full-text search index.
- **Governors** to stop noisy neighbors.
- **Hyperforce** as the current public-cloud infrastructure layer.

### Cited Findings
- **Kernel** [V]:
  - Creating an object "does not create a database table or compile code". The kernel materializes tenant-specific apps from metadata at runtime.
  - One shared multitenant database with **a single schema**.
  - Kernel code (Salesforce) is separated from tenant metadata (customers and ISVs).
  - Metadata updates happen **without locking or downtime**, and recently used metadata is cached in memory.
  - Source: [architect.salesforce.com: Platform Multitenant Architecture](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- **UDD** [V]: `MT_Objects` holds ObjID, OrgID, and ObjName. `MT_Fields` holds FieldID, OrgID, ObjID, FieldName, datatype, IsIndexed, and **FieldNum** (the flex-slot position). **Compiled Apex is stored as metadata** in the UDD and loaded into a per-org MRU cache — [architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- **MT_Data** [V]:
  - Each row has GUID, OrgID, ObjID, Name (a "natural name"), **Value0…ValueN flex columns** (variable-length strings, canonical format, converted with DB functions on read and write), **four audit columns**, and IsDeleted.
  - **Fields of the same object cannot share a slot, but one slot can serve fields from different objects.**
  - **MT_Clob** stores long text up to **131,072 characters** out of row.
  - Source: [architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
  - **N is not stated** on the architect page. The original 2008 whitepaper and QCon talk describe **500 flex columns (Value0–Value499)** [D; widely cited but not verified this session] — [Force.com Multitenant Architecture whitepaper (dev wiki)](https://developer.salesforce.com/wiki/multi_tenant_architecture) (403 to automated fetch); [Craig Weissman, QCon SF 2008 slides](https://qconsf.com/sf2008/dl/qcon-sanfran-2008/slides_/CraigWeissmann_The_Magic_Behind_Multi_Tenancy.pdf)
- **Pivot and index tables** [V]:
  - **MT_Indexes**: strongly typed StringValue, NumValue, and DateValue columns, populated **synchronously** from indexed fields, with non-unique native indexes. It uses case-folding for multilingual search.
  - **MT_Unique_Indexes**: native unique indexes that enforce custom-field uniqueness.
  - **MT_Fallback_Indexes**: the Name of all records, for fallback search when the search engine is overloaded.
  - **MT_Name_Denorm**: ObjID plus Name, for quick parent and child display without joins.
  - **MT_Relationships**: two unique composite indexes for traversal in both directions.
  - **Field history** goes asynchronously into an internal pivot table.
  - Source: [architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
  - The earlier search snippet also names these "Indexes", "UniqueFields", and "Relationships" pivot tables in the 2008 material [V-snippet] — [O'Reilly excerpt of the whitepaper: Indexes pivot table](https://www.oreilly.com/library/view/the-forcecom-multitenant/30000LTI00089/30000LTI00089_ch08lev1sec5.html)
- **Partitioning** [V]: "All data, metadata, pivot tables, and indexes are physically partitioned by OrgID using native database partitioning", and the optimizer applies **partition pruning** — [architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- **Optimizer** [V]: statistics are kept at tenant, group, and user level, including custom-index stats and picklist histograms. Pre-queries consult the security tables (Groups, Members, GroupBlowout, CustomShare). It uses a four-way strategy matrix (user visibility × filter selectivity; see J2) — [architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- **Search** [V]: a separate full-text engine with **a separate index per org**. Asynchronous indexing reads a "to-be-indexed" table. Per-user and per-org MRU caches cover not-yet-indexed rows. Ranking considers the user's security domain. A fallback search queries Name directly — [architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- **Online schema change** [V]: schema changes are metadata updates that do not block other orgs. A type change (for example picklist to text) uses a **new slot plus a bulk copy**, and roll-up summaries compute in the background — [architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)
- **Large-data-volume guidance** [V-search snippet]: Salesforce's LDV best-practice guide has a "Multitenancy and Metadata Overview" — [LDV guide](https://developer.salesforce.com/docs/platform/salesforce-large-data-volumes-bp/guide/ldv-deployments-concepts-multitenancy-and-metadata.html)
- **Patents** [V-search result]: Salesforce patent "Custom entities and fields in a multi-tenant database system" (US10713230B2) describes the custom-field/flex-column design — [Google Patents](https://patents.google.com/patent/US10713230)
- **Not covered by the published architect page** [V]: cell/pod architecture, number of MT_Data tables, and the value of N — [architect](https://architect.salesforce.com/fundamentals/platform-multitenant-architecture)

### Inferences
- [I] Modern re-implementations on Postgres usually pick one of three designs:
  - (a) Salesforce's EAV-hybrid: a wide generic row plus typed index pivot tables.
  - (b) JSONB columns with expression or GIN indexes. This is a near-equivalent of flex columns with typed index extraction.
  - (c) Real per-tenant DDL.
  - Salesforce's documented reasons for (a) are: no DDL on customization, online schema change, OrgID partition pruning, and the ability to share the query optimizer and caches across tenants.
- [I] Instances and pods (NA##, EU##, and so on) are well known publicly but not covered by the architect page. Treat pod/cell sizing as unknown.

### Gaps
- The original whitepaper text (developer.salesforce.com/wiki) returned 403 to automated fetch. The "500 flex columns" figure is therefore unverified this session.
- No official 2026 publication was found describing changes to the MT_Data design under Hyperforce (for example on AWS Aurora/Postgres versus Oracle). **Unknown.**
