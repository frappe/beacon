# Alerts

## Rules

A SQL rule is one ClickHouse query that finds a cause, such as a host that is down or a disk that is almost full. It returns only failing rows. An empty result means that all is well.

Each row has these columns:

| Column | Meaning |
| --- | --- |
| `resource_id` | The resource that fails, as Datum names it. |
| `alert_key` | The check inside the rule, such as a disk path. Use `''` when the rule has one check. |
| `value` | A number that shows how bad it is. |
| `detail` | One line that a responder can read. |
| `severity` | Optional. `Low`, `Medium`, `High` or `Critical` for this row. |
| `affected` | Optional. A `Map(String, String)` of what fails inside the resource, such as the servers of a region, to one line each. |

A pair of `resource_id` and `alert_key` occurs one time. A duplicate pair, a missing column or more than 50,000 rows fails the whole query.

Beacon keeps the first 50 entries of `affected`, each cut to 200 characters, with the detail: when the alert fires and when its severity changes. The Overview tab of the incident lists them, from the newest row while the alert fires. A name that is the `resource_id` of a resource in the region links to its Metrics, Log viewer and owner. An SLO burn lists the reporters that fail now instead. The chat message names the first 3 next to the resource.

Keep rules few. Each rule must point to one fix. Put a family of checks, such as all disk checks of a host, in one rule, and use the check name as the `alert_key`. Do not add a rule for one site or one VM when its own layer already tells its owner.

### Header

The lines at the top of the file set the rule fields:

```sql
-- title: Host disk almost full
-- description: A disk on the host has little free space.
-- severity: High
-- resource_type: Metal Host
-- runbook_url: https://example.com/runbooks/host-disk-full.md
-- interval: 300
-- pending_for: 300
-- resolve_after: 600
SELECT ...
```

| Field | Meaning |
| --- | --- |
| `description` | Optional. What broke, in one line. The incident Overview shows it. |
| `severity` | The highest severity of the rule. A row can set a lower one. |
| `resource_type` | The registry type of the resources in the rows, such as `Metal Host`. When the rows can have more types, write a list, such as `Metal Host, Virtual Machine`. Beacon drops each row for a resource of another type. The sync warns about a type that no resource has. |
| `interval` | Seconds between two runs. |
| `pending_for` | Seconds a row must fail before the alert fires. It must be at least `interval`, so an alert fires at the earliest on the second failing run. |
| `resolve_after` | Seconds without a row before a firing alert recovers. |
| `scope_includes_descendants` | 1 when the incident must cover everything under the resource, such as the VMs of a host. |
| `charts` | Optional. The chart keys that show the cause, separated by commas, such as `host-memory, host-pressure`. The incident Overview shows these charts as trends before the key numbers. Metrics marks each alert of the rule on these charts, and on no other chart. The sync warns about a key that no chart has. |
| `runbook_url` | The URL of the responder steps. Each High or Critical rule must have one. The sync warns about each one without it. |

### Severity

| Severity | Use it for |
| --- | --- |
| Critical | Customers are down now, and a person must act at once. |
| High | Customers are or will soon be affected. It pages. |
| Medium | A person must look today. Chat only. |
| Low | Something to know about. Chat only. |

Use the `severity` column when one rule has a soft limit and a hard limit. For example, a disk with less than 25% free is Low, and with less than 10% free it is High.

A Pending alert takes the severity of its current row. A Firing alert takes the severity of its current row and stores the value and detail of that row. A higher severity raises its incident. A lower one does not lower the incident and calls nobody. A Low alert does not hold an incident open. Each run keeps the newest value and detail of a Firing alert in the cache for 1 hour, with no database write, and the alert form and the incident overview show them.

### HTTP and TLS rules

An HTTP rule is a file with only header lines: a URL, a region and the expected status or text. A TLS rule has a host and the minimum days left on its certificate. Each minute, the region run checks the endpoint from the Beacon site and raises or resolves an alert on the region resource.

A TLS rule fails when the connection or the handshake fails, when the certificate does not verify for the host, or when fewer days are left than the minimum.

The region header names one region, or `all` for every active region. Each region then has its own alert. Leave the header out when the region depends on the site, such as for a Central check. Beacon then adds the rule turned off, and you set its Regions in Desk and turn it on.

The URL and the host can use these variables. Beacon fills them in for each region:

| Variable | Value |
| --- | --- |
| `{region}` | The region name. |
| `{wildcard_domain}` | The Wildcard Domain of the region. |
| `{atlas_url}` | The scheme and host of the Base URL of the region's `atlas` Resource Source. |
| `{central_url}` | The Central URL in Beacon Settings. |

When a variable has no value in a region, Beacon logs an error and skips the rule there. The alert keeps its state, as after a failed query.

## One evaluation

Each minute, Beacon queues one job for each region that has due rules. The job uses the start of its minute as the time of each evaluation, so a rule with `interval` 60 runs each minute even when the job starts late, and the pending and clean timers count whole minutes. For each due rule in that region, it does these steps:

1. When the region is Unreachable, skip the rule. The region alert covers it.
2. Run the query as the read-only `beacon` user, with a time limit.
3. When the query fails, add 1 to the error count and stop. Nothing changes. After 3 errors in a row the rule is Broken, and the control panel shows it in red.
4. When the last good run is older than 3 intervals, restart the pending and clean timers, because the time is no longer continuous.
5. Drop the rows of unknown resources, of resources that are not of the rule's resource type, of resources that are not checked, and of resources that are new in the last 10 minutes.
6. Compare the rows with the open alerts and write only the changes.
7. Make sure that each Firing alert belongs to an incident. Each minute, the recovery sweep checks whether an incident whose alerts all recovered can close.

## Alert states

One alert is one problem on one resource, from its start to its end. Beacon writes the alert only when its state changes.

```mermaid
stateDiagram-v2
    [*] --> Pending: a new row
    Pending --> Firing: the row fails for pending_for
    Pending --> Resolved: Cleared, a good run without the row
    Firing --> Firing: the row comes back before resolve_after
    Firing --> Resolved: Recovered, no row for resolve_after
    Pending --> Resolved: Resource Removed or Disabled
    Firing --> Resolved: Resource Removed or Disabled
    Resolved --> [*]
```

A query error or an Unreachable region changes no state. The `STATUS` state machine of the alert refuses every other move, so a Resolved alert never fires again. A Resolved alert stores its resolution: Cleared, Recovered, Resource Removed or Disabled.

| From | Event | To |
| --- | --- | --- |
| none | A new row | Pending. A built-in rule with `pending_for` 0, such as Beacon cannot read metrics, fires at once. |
| Pending | The row fails for `pending_for` | Firing |
| Pending | A good run without the row | Resolved (Cleared) |
| Firing | No row for `resolve_after` | Resolved (Recovered) |
| Firing | The row comes back before `resolve_after` | Firing, and the clean timer stops |
| Pending, Firing | The query fails, or the region is Unreachable | No change |
| Pending, Firing | The resource is removed or no longer checked | Resolved (Resource Removed) |
| Pending, Firing | The rule, the region or monitoring of the resource is disabled | Resolved (Disabled) |

A query error never resolves an alert. A Resource Removed alert is not a recovery.

Beacon keeps Cleared alerts for 7 days and other resolved alerts for 90 days. The Alert list hides Cleared alerts by default, because they never fired.

## Suppression

A suppressed alert keeps its state, but it does not join an incident and does not page. Beacon computes suppression when the alert starts, and again each minute in the region run.

An alert is suppressed when:

- a person silenced the alert, and the silence has not ended, or
- a person silenced its rule, and the silence has not ended, or
- an In Progress maintenance covers its resource, and for 10 minutes after the maintenance ends, so rebooted hosts can come back, or
- the maintenance has "Mute SLO Burn" set, and the alert is a burn alert of a region in the maintenance.

A silence ends at a set time, at most 30 days later, or when a person ends it. It needs a reason. The Suppressed By field of the alert shows what mutes it.

## Region health

Each minute, the region run probes ClickHouse. After 2 failed probes, the region is Unreachable. Beacon raises one Critical alert, "Beacon cannot read metrics", skips the rules of the region, and shows its services as Unknown.

When more than half of the hosts that Atlas syncs are silent in Datum, the region is Suspect. Rules still run, and the services show as Unknown. After 2 good checks the region is OK again.
