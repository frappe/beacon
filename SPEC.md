# Beacon specification

This file is the code contract: where each behavior lives, the jobs, the extension points and the invariants. The [design](docs/README.md) describes what Beacon does and why.

## Module map

Beacon is the only Frappe module. All DocTypes and their form scripts live in `beacon/beacon/doctype/`. Python packages group related behavior.

Every DocType name starts with `Beacon `. For example, `Beacon Incident` uses `beacon/beacon/doctype/beacon_incident/`.

| Package | Folder | Owns | Key files |
|---|---|---|---|
| Core | `beacon/core` | Scheduled work, record transactions, state machines, definitions, public status data, site setup | `scheduler.py`, `transaction.py`, `state_machine.py`, `definitions.py`, `status_page.py`, `setup.py`, `jobs.py`, `heartbeat.py`, `exceptions.py` |
| Resource | `beacon/core/resource` | Resource sync, resource tree, region selection, ClickHouse access, region probe, resource charts and logs | `source.py`, `source_client.py`, `registry.py`, `regions.py`, `tree.py`, `clickhouse.py`, `region_probe.py`, `charts.py`, `logs.py` |
| Alert | `beacon/core/alert` | Rule evaluation, alert transitions, burn rule lookups, silence and maintenance suppression | `rule_evaluator.py`, `evaluation_schedule.py`, `reconciler.py`, `states.py`, `rules.py`, `suppression.py` |
| Incident | `beacon/core/incident` | Alert matching and coordination, overview data, escalation, notifications, status page subscriptions | `matcher.py`, `coordinator.py`, `overview.py`, `escalation.py`, `notifiers.py`, `chat_message.py`, `open_incidents.py`, `postmortem.py`, `subscription.py` |
| Service | `beacon/core/service` | Service measurements, damped status, minute history, error budget, burn alerts and published impact | `measurement.py`, `status.py`, `history.py`, `burn.py`, `impact.py` |
| API | `beacon/api` | Guest status page methods and Twilio callbacks only | `status.py`, `twilio.py` |
| Status page | `frontend/` | The Vue app at `/` | `src/main.js`, `src/api.js`, `src/pages/` |
| Desk islands | `frontend/src/islands` | Read-only frappe-ui views in Desk: the Desk pages Metrics (`beacon-metrics/<resource>`, island `beacon.metrics`) and Log viewer (`beacon-logs/<region>/<resource>`, island `beacon.log_viewer`), which open at the `?from=&to=` window of the link, in `beacon/beacon/page/`, and `beacon.incident_overview` in the Overview tab of Beacon Incident, which shows the charts that the cause rule names, the parent of the cause resource, and links to its Atlas and Central records | `api.js`, `MetricsPage.vue`, `LogsPage.vue`, `ResourcePicker.vue`, `TimeWindow.vue`, `ResourceCharts.vue`, `ChartPanel.vue`, `LogViewer.vue`, `IncidentOverview.vue`, `../build-islands.mjs` |
| Desk actions | `beacon/public/js/beacon.bundle.js` | `beacon.add_action`, `beacon.add_silence_actions`, the `beacon.show_*` result renderers and `beacon.RecordView`, used by every form script | `document_action.js`, `result_view.js`, `record_view.js` |

## Desk dashboard

The Beacon app icon opens the native Workspace at `/desk/beacon`. Its Sidebar groups Operations, Health, Configuration and Logs. Logs start collapsed.

The public status page link sits directly below Dashboard. On phones, `beacon/public/css/beacon.bundle.css` places two Number Cards per row on this Workspace.

Six Number Cards count open incidents, firing alerts, active maintenance, active regions, services and monitored resources. Each card opens its filtered list. Open incidents exclude maintenance. Monitored resources exclude terminated resources and resources with monitoring disabled.

The Workspace uses native Quick Lists for open incidents and firing alerts. Shortcuts open service health, maintenance and on-call settings. Frappe applies document permissions to counts, lists and navigation.

**Beacon health**, under Health, opens the Desk Dashboard `Beacon Health` (`beacon/beacon/beacon_dashboard/`). Insights is a required app. Its island shows the Insights dashboard that the dashboard links, from the standard workbook `beacon/beacon/insights_workbook/beacon_health/beacon_health.json`. The charts read the site database for the last 30 days: incidents, average time to acknowledge and resolve, notification delay and failures by channel, the noisiest rules, and the SLI of each service. To change a chart, edit it in Insights in developer mode. Insights writes the workbook file back.

The definitions live in `beacon/beacon/workspace/`, `beacon/beacon/sidebar/` and `beacon/beacon/number_card/`. These records sync through normal migration. The dashboard has no separate frontend or custom API.

## Jobs

| Schedule | Entry point | Work |
|---|---|---|
| Every minute | `jobs.run_schedule` | `BeaconScheduler`: advances maintenance, resolves disabled alerts, queues each active region, runs the recovery sweep (`BeaconIncident.close_recovered`), advances escalations, queues lost notifications again (`BeaconNotification.requeue_waiting`) and sends the heartbeat. Beacon holds the heartbeat while a rule evaluation or a queued notification is more than 5 minutes late, so the external service also knows when the workers stop. |
| Every minute, per region | `jobs.run_region_schedule` | `RegionSchedule`: probes the region, measures services, refreshes suppression and coordinates incidents. |
| Every minute | `jobs.sync_sources` | `BeaconResourceSource.queue_due_syncs` queues `sync` for each enabled source with `frappe.enqueue_doc`. |
| Every minute | `jobs.evaluate_due_rules` | `RegionEvaluation.queue_due` queues one `jobs.evaluate_region` job per region with due evaluations. |
| Daily | `jobs.delete_old_rows` | `RecordRetention` removes expired records. |
| Daily | `jobs.remind_open_incidents` | `OpenIncidents.remind` posts to chat one table of the incidents open for more than a day, oldest first. |
| Daily | `jobs.remind_postmortems` | `Postmortem.remind_missing` posts to chat one reminder at 3 days and one at 7 days for each required postmortem that is still empty. A missed daily run skips that reminder. |
| After commit | `jobs.deliver_notification` | `BeaconNotification.send` sends one Beacon Notification. When an email or call fails, it posts the error to chat at most once for each incident and channel in an hour. |
| After migrate | `definitions.create_built_in_rules` | Creates the built-in rules. |
| Sync Definitions in Beacon Settings | `definitions.DefinitionSync` | Reads `rules/*.sql`, `rules/*.http`, `rules/*.tls`, `services/*.sql` and `charts/*.sql` from each definition source on GitHub and applies them. Runs only on demand. |

Region, evaluation and source sync jobs use the `long` queue. Notification jobs use the `short` queue, so a page does not wait behind slow region runs. Scheduled and queued entry points run as Administrator through `run_as_admin`.

## Ownership

- DocTypes own document state, permissions and public actions. Actions use workflow objects where a workflow spans records.
- `RuleEvaluator`, `ResourceSync`, `IncidentCoordinator` and `ServiceMeasurement` own their domain workflows.
- `BeaconIncident` and `BeaconAlert` own their status. Each has a `STATUS` `StateMachine` (`core/state_machine.py`) that lists the allowed moves, and only `STATUS.move` changes the field. A refused move raises `StateError`. The incident actions, the maintenance actions and the alert methods (`fire`, `resolve`) are the only callers. `IncidentEscalation` owns the escalation field. A silence is the `silenced_until` field of an alert or a rule, and the `silence` method of each DocType sets it.
- `IncidentMatcher` decides which open incident an alert joins and does not read or write the database.
- `AlertReconciler` compares rule rows with the open alerts and calls the `BeaconAlert` methods. It changes alerts only. The alert package does not import the incident package. The recovery sweep finds incidents whose alerts all recovered.
- `RegionSelection` owns which active regions a rule or service runs in. `AlertRules` owns burn rule names and the responder wording of a burn.
- `jobs.py` owns queue entry points and queue options. Scheduler hooks delegate to workflow objects.
- `ResourceSourceClient`, `ClickHouseClient` and the `Notifier` subclasses own remote calls. These adapters do not decide incident or alert transitions. `ClickHouseClient.query` gives every rule and SLI query `{region:String}` and `{excluded:Array(String)}`, the resource IDs of the region with monitoring disabled.
- `SourceSync` owns one repository's file definitions, and `DefinitionFile` parses one file. `EvaluationSchedule` owns the set of required rule evaluation records.
- `BeaconNotification` owns its delivery status, writes its own rows and verifies the phone responses. The Twilio API receives the callback and rejects an invalid one.

## Extension points

- **Definition source:** a GitHub repository in Beacon Settings, with a branch and a folder that holds `rules/`, `services/` and `charts/`. The GitHub Token is optional and needed only for private repositories. Each app keeps the rules, services, charts and runbooks for its own telemetry in `beacon/` of its repository. For example, Atlas keeps its host and service node rules there. Beacon has a built-in "Beacon cannot read metrics" rule. A service is an Alert Rule of kind SLO Burn, so its file and its burn rule are one record. All other rules and services come from definition sources. A sync reads and checks every file first: a bad header, a name that another source owns, or a failing new or changed rule or chart query stops that source before any write. It then applies each definition in its own committed `RecordTransaction`; a failed save is logged and named in the sync result. A rule or service whose file is gone is turned off and marked Removed From Source. It comes back on when the file comes back. A chart whose file is gone is deleted. Another source can take a name over when the old source removed its file or is no longer configured, so a rule can move between repositories. Services come only from files, and so do the rules that a file defines: Desk can only change Enabled, and the Query Region of a service (`DESK_FIELDS`). A global service file can leave `query_region` out, because it depends on the site; the sync warns until Desk sets it. A service's Enabled turns its measurement and burn alerts on or off. A Declared service has no burn alerts. A rule made in Desk is Custom, an SQL, HTTP or TLS rule that staff can change. A file with the same rule key takes a Custom rule over on the next sync. The sync result warns about each High or Critical rule without a `runbook_url`, because a page must tell the responder what to do.
- **Rule:** add `<folder>/rules/<rule-key>.sql` to a definition source. The header lines (`-- title:`, `-- description:`, `-- severity:`, `-- resource_type:`, `-- interval:`, `-- pending_for:`, `-- resolve_after:`, `-- scope_includes_descendants:`, `-- depends_on:`, `-- runbook_url:`) set the Alert Rule fields. The description tells the responder what broke. The query returns one row per failing resource with the columns `resource_id`, `alert_key`, `value`, `detail`. An optional `severity` column (`Low`, `Medium`, `High` or `Critical`) overrides the header severity for that row, so one rule can page at a hard limit and post at a soft limit. The header severity is the highest severity of the rule, so the runbook check applies. A Pending alert takes the severity of its current row. An optional `affected` column, a `Map(String, String)`, names what fails inside the resource; Beacon stores its first 50 entries on the alert with the detail. A Firing alert only escalates, and it then stores the value, detail and affected of the row that made it worse. A pair of `resource_id` and `alert_key` occurs once. The limit is 50,000 rows. `RuleEvaluator` drops a row whose resource is unknown or is not of a type that `resource_type` lists, because only `resource_id` comes from the token of the sender.
- **HTTP rule:** add `<folder>/rules/<rule-key>.http` with only header lines: `-- title:`, `-- description:`, `-- severity:`, `-- url:`, `-- region:`, and optionally `-- expected_status:` (200), `-- expected_text:`, `-- timeout:` (10 seconds), `-- pending_for:`, `-- resolve_after:`, `-- runbook_url:`. Each minute the region run of each region of the rule calls the URL from the Beacon site (`core/alert/endpoint_check.py`), with no row lock, then raises or resolves the alert on the region resource. A region outage does not suppress it.
- **TLS rule:** add `<folder>/rules/<rule-key>.tls` with `-- title:`, `-- description:`, `-- severity:`, `-- host:`, `-- region:`, and optionally `-- minimum_days_left:` (14), `-- timeout:`, `-- pending_for:`, `-- resolve_after:`, `-- runbook_url:`. It runs like an HTTP rule. `region: all` runs an HTTP or TLS rule in every active region. A file with no `region` makes a rule that is off, and Desk sets its Regions and turns it on; the sync warns until it has Regions. `EndpointVariables` fills `{region}`, `{wildcard_domain}`, `{atlas_url}` and `{central_url}` in the URL or host; the rule validates the names on save.
- **Service:** add `<folder>/services/<service>.sql` to a definition source. The header lines (`-- title:`, `-- description:`, `-- scope:`, `-- query_region:`, `-- slo_target:`, `-- sla_target:`, `-- major_outage_below:`, `-- show_on_status_page:`, `-- sort_order:`, `-- page_on_burn:`, `-- measurement:`, `-- status_page_group:`) set the fields of the SLO Burn Alert Rule that is the service. The title and description are the customer text on the status page. The SLI query returns one row per reporter with `resource_id`, `good`, `valid`, `last_ts`. A `Declared` service has no query; the scheduler skips it, its burn alerts resolve, and `StatusPage` sets its status and days from published incidents.
- **Chart:** add `<folder>/charts/<chart-key>.sql` to a definition source. `ChartQuery` and `ResourceCharts` in `core/resource/charts.py` run and check the query, and `LogSearch` in `core/resource/logs.py` reads the logs of a region or of one resource in it. See the [developer guide](docs/integration.md#9-sync-and-watch) for the header lines, columns and parameters.
- **Resource Source:** the Base URL is the API root of a service. A regional service serves `GET <base>/beacon/resources` with `{"resources": [{resource_id, resource_type, parent_id, title, status}]}` and an `ETag`. Atlas serves it at `/api/atlas/beacon/resources`. Beacon finds a resource by the `resource_id` that telemetry reports. Beacon signs in with the Frappe API key of a user on the service (`Authorization: token key:secret`).
- **Notification channel:** subclass `Notifier` in `core/incident/notifiers.py`, implement `is_enabled` and `send`, and add it to `NOTIFIERS`.
- **Action:** add one whitelisted controller method that staff and Beacon both call. Decorate an action that only writes to the database with `@document_action` (`core/transaction.py`): a lock conflict rolls back, reloads the document and runs the action again up to 3 times. An action that makes a remote call uses `@frappe.whitelist`. The form calls it through `beacon.add_action`; scripts and chat-ops call `POST /api/v2/document/<DocType>/<name>/method/<method>`.

For example, acknowledge an incident with `POST /api/v2/document/Beacon%20Incident/<name>/method/acknowledge`.

## Coverage

Each rule file lives in the repository of the producer it reads. A rule about one app raises its alert on the resource of that app, so a failure of one app does not join an incident of every region resource. For example:

| Area | Producer | Resource |
| --- | --- | --- |
| Hosts | Atlas host sync age, metald VM states and host system metrics | Metal Host |
| Regional services | Atlas readiness probes, Vector on each node | Service node |
| Sites | Pilot `pilot_sites` gauge | Virtual Machine |

## Invariants

- Beacon only reads ClickHouse. Datum owns the schema, the `latest_value` and `counter_increase` views and the read-only `beacon` user.
- Datum stores `ts` in UTC, and the site runs in UTC. `SiteSetup.configure` sets the time zone on install and on every migrate. Desk shows times in the time zone of each user, as Frappe does. The status page shows times in the visitor's time zone. Its history days stay UTC days.
- A rule or SLI query error never resolves an alert. A failed fetch never removes a resource.
- `AlertReconciler` writes alerts only on transitions. `BeaconAlert` saves only the fields that changed. `BeaconAlert.remember_now` keeps the newest row of a Firing alert in the cache for the form.
- `alerts_recovered_at` records that Beacon acted on the recovery of an incident's alerts, so the sweep acts one time. An alert that joins clears it. A reopen sets it, so the sweep does not close a reopened incident again.
- After each evaluation and each scheduled region run, every Firing, unsuppressed Medium, High or Critical alert belongs to an open incident. `IncidentCoordinator` owns this and holds one advisory lock per region. Low alerts do not open or join incidents; non-burn Low alerts post once to chat when they fire.
- A service with an SLA Target also has the burn alert `sla`. It fires when the error rate is above `100 - sla_target` percent in the last hour and in the last 15 minutes.
- A burn window alerts only when Service Minutes cover half of it and it has 100 valid events. The daily history, coverage, status minute counts and the 30-day error budget aggregate the Service Minutes, which are kept 90 days. The error budget projects valid events to 30 days until 30 days are measured. A fast, medium or SLA burn alert pages only when, in one minute of its short window, 3 reporters were bad, or every reporter when fewer than 3 reported. Otherwise its severity is Low, because one bad reporter has its own resource alert.
- Beacon never publishes an incident and never reopens a public one.
- Status page methods return only published data and cache each result for 60 seconds. `StatusCache.clear` removes the keys an action changes, after the commit.
- A visitor can follow one published incident by email or RSS. `subscribe` (rate limited) stores a Pending `Beacon Incident Subscriber` and emails a confirmation link. The email links open `/subscription/<token>`, and that page posts to `change_subscription`, so a mail client that opens links ahead changes nothing. `IncidentSubscription.queue_new_updates` runs on each incident save and queues `notify_subscribers` for each new public update, which emails each Confirmed subscriber with an unsubscribe link. `get_incident_feed` returns the public updates as RSS 2.0.
- A notification row is written in the caller's transaction and sent after commit. No remote call runs under a database lock. A Low or Medium incident posts to chat only. A High or Critical incident also emails and calls. A queued call, or an escalation email with a call round, is cancelled when its incident closed or its escalation stopped before the job sent it. A closing email with call round 0 is still sent. An escalation email is written once for each responder in each round.
- A job that works on many records runs each record through `RecordTransaction` (`core/transaction.py`). Each record has its own transaction. A lock conflict (deadlock, MariaDB 11.8 snapshot isolation error 1020, lock wait timeout) rolls back and retries the record up to 3 times. Another failure rolls back that record and writes an Error Log with the record as reference. One record never stops the loop, and each step of a region run is separate.
- Remote calls (ClickHouse, Twilio, resource sources) run before the rows are locked. Then `RecordTransaction.start_new` starts a new transaction, and the work locks its rows before it reads them. A retry repeats only the database write, so a notification is never sent twice. A changed rule query is checked in ClickHouse before the save locks the rule row.
- Lock order: the incident row before its alert rows. Incident actions, the coordinator, merge, the recovery sweep and phone acknowledge follow it. Alert work never locks an incident, so it never waits for an incident while it holds alert locks.
- Advisory locks serialize work that spans a remote call: one coordinator run per region, one run per rule evaluation, one sync per resource source.
- An incident records who found the problem first (Detected By). Beacon sets Alert for the incidents it opens. `Postmortem` requires a postmortem for a published incident or one where a person set Postmortem Required, and on resolve starts an empty RCA from its template. The template holds the action items as a plain checklist. The Post Update, Resolve and Publish dialogs start with the usual message for the status.
- A failure that repeats every minute writes one Error Log, not one per run. A rule evaluation logs when its state changes. A resource source logs its first failed fetch and posts to chat after 5 failed fetches in a row. A region probe logs only when the region was not already Unreachable.
- Form actions reload the form before `frm.call`, so they send the current record. A draft action, such as a test, runs on the form as edited and saves nothing. Read-only methods use `@frappe.read_only()`.
- Affected resources are computed when a person asks for them: the scope rows plus the resources of the incident's alerts, with child resources when the rule includes them. Nothing is stored for each resource. When a region is unreachable, the region alert covers only the region resource.
- During an outage the coordinator posts one chat message for each incident in each run, with the alerts that joined. An alert of a rule and resource that the incident already has joins silently. When a firing alert gets worse, `queue_severity_raise` runs `IncidentCoordinator.raise_severity`, which adds the alert to its incident again, so the incident takes the higher severity. A rule that becomes Broken posts once, and posts once when it works again. A resource source posts once when it starts to fail.
- Each function has a cyclomatic complexity of 7 or less. Ruff checks it (`C901`).

## Development

- Build the status page with `yarn build` in the app folder. It writes `beacon/public/frontend/` and `beacon/www/status.html`, then runs `yarn build:islands`. All are build output and are not in git.
- `yarn build:islands` in `frontend/` builds the Desk islands with `buildIslands` from `@framework/ui` into `sites/assets/beacon/dist/island/`. A Vue Component field names the island in its options and gets `doctype`, `name` and `doc` as props. A Desk Page with type `Frappe UI` names the island in `island` and gets `route` and `query` as props. The islands read only whitelisted GET methods: `get_charts` and `get_chart` on Beacon Resource, `get_logs` on Beacon Region, and `get_overview` on Beacon Incident.
- Use `yarn dev` in `frontend/` for a Vite server that proxies `/api` to `beacon.localhost:8000`.
