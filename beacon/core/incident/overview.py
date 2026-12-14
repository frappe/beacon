from __future__ import annotations

import json
from datetime import timedelta
from typing import TYPE_CHECKING
from urllib.parse import urlencode

import frappe
from frappe.query_builder.functions import Coalesce
from frappe.utils import get_datetime, now_datetime

from beacon.beacon.doctype.beacon_alert.beacon_alert import BeaconAlert
from beacon.core.alert.rules import BURN_KIND, AlertRules
from beacon.core.alert.states import OPEN_ALERT_STATUSES, SEVERITIES
from beacon.core.resource.registry import ResourceMatch, ResourceRegistry

if TYPE_CHECKING:
	from beacon.beacon.doctype.beacon_incident.beacon_incident import BeaconIncident

OVERVIEW_ALERT_FIELDS = (
	"name",
	"title",
	"detail",
	"severity",
	"status",
	"started_at",
	"fired_at",
	"clean_since",
	"resolved_at",
	"resolution",
	"resource",
	"resource_title",
	"rule",
)


class IncidentOverview:
	"""Read-only Overview tab data and affected-resource listing for one Beacon Incident."""

	def __init__(self, incident: BeaconIncident):
		self.incident = incident

	def get_overview(self) -> dict:
		"""The worst open alert, else the oldest alert, and the incident's alerts for the Overview tab."""
		rows = self._get_alerts()
		open_rows = [row for row in rows if row.status in OPEN_ALERT_STATUSES]
		cause = (
			max(open_rows, key=lambda row: SEVERITIES.index(row.severity))
			if open_rows
			else (rows[0] if rows else None)
		)
		if cause:
			cause.rule_title, cause.rule_description = AlertRules.get_problem_text(
				cause.rule_kind, cause.rule_title, cause.rule_description
			)
		return {
			"cause": cause,
			"alerts": [
				{field: row.get(field) for field in OVERVIEW_ALERT_FIELDS}
				for row in sorted(rows, key=lambda row: row.status not in OPEN_ALERT_STATUSES)[:50]
			],
			"total": len(rows),
			"firing": sum(row.status == "Firing" for row in rows),
			"notifications": frappe.get_all(
				"Beacon Notification",
				filters={"incident": self.incident.name},
				fields=["channel", "responder", "status", "sent_at", "answered_at"],
				order_by="creation desc",
				limit=30,
			),
			"history": self._get_history(rows),
			"cause_resource": cause.resource if cause else None,
			"chart_keys": AlertRules.get_chart_keys(cause.charts) if cause else [],
			"central_url": self._get_central_url(cause),
			"parent": self._get_parent(cause),
			"window": self._get_window(rows),
			"affected": self._get_affected(cause),
		}

	def get_affected_resources(self) -> list[list[str]]:
		"""The resources in the scope and under the incident's alerts, read from the registry when asked, as CSV rows."""
		alerts = self._get_alerts()
		with_descendants = {alert.rule for alert in alerts if alert.scope_includes_descendants}
		regions = {*(scope.region for scope in self.incident.scope), *(alert.region for alert in alerts)}
		registries = {region: ResourceRegistry(region) for region in sorted(regions)}
		matches = [ResourceMatch.from_row(scope) for scope in self.incident.scope]
		for alert in alerts:
			resource = registries[alert.region].get(alert.resource)
			if resource:
				matches.append(
					ResourceMatch(
						alert.region,
						resource.resource_type,
						resource.resource_id,
						alert.rule in with_descendants,
					)
				)

		columns = ("region", "resource_id", "resource_type", "title", "status", "path")
		rows = [["Region", "Resource ID", "Type", "Title", "Status", "Path"]]
		for registry in registries.values():
			rows += [
				[resource.get(column) for column in columns]
				for resource in sorted(registry.by_name.values(), key=lambda row: row.path or "")
				if any(match.covers(resource) for match in matches)
			]
		return rows

	@staticmethod
	def _get_affected(cause: frappe._dict | None) -> list[dict]:
		"""What fails inside the cause resource. A burn names the reporters that fail now. A rule names what
		fails in its newest row. A name that is a resource of the region links to it."""
		if not cause:
			return []
		if cause.rule_kind == BURN_KIND:
			reporters = frappe.db.get_value(
				"Beacon Service State", {"service": cause.rule, "region": cause.region}, "bad_reporters"
			)
			names = (reporters or "").split()[:50]
			resources = frappe.get_all(
				"Beacon Resource",
				filters={"name": ("in", names or [""])},
				fields=["name", "resource_id", "url"],
			)
			return [
				{"key": row.resource_id, "text": "", "resource": row.name, "url": row.url}
				for row in resources
			]

		pairs = json.loads(cause.affected or "[]")
		resources = {
			row.resource_id: row
			for row in frappe.get_all(
				"Beacon Resource",
				filters={"region": cause.region, "resource_id": ("in", [key for key, text in pairs] or [""])},
				fields=["name", "resource_id", "url"],
			)
		}
		return [
			{
				"key": key,
				"text": text,
				"resource": resources[key].name if key in resources else None,
				"url": resources[key].url if key in resources else None,
			}
			for key, text in pairs
		]

	@staticmethod
	def _get_central_url(cause: frappe._dict | None) -> str | None:
		"""Central names its VMs by its own ID, so the link filters its list on the Atlas VM ID."""
		central_url = frappe.db.get_single_value("Beacon Settings", "central_url")
		if not (cause and central_url and cause.resource_type == "Virtual Machine"):
			return None
		return (
			f"{central_url.rstrip('/')}/desk/virtual-machine?{urlencode({'atlas_vm_id': cause.resource_id})}"
		)

	@staticmethod
	def _get_parent(cause: frappe._dict | None) -> dict | None:
		"""Where the cause resource runs now, such as the host of a VM. It can differ from where it ran during the incident."""
		if not (cause and cause.parent_resource):
			return None
		parent = frappe.db.get_value(
			"Beacon Resource",
			cause.parent_resource,
			["name", "title", "resource_id", "resource_type", "region", "url"],
			as_dict=True,
		)
		if parent:
			parent.firing = frappe.db.count("Beacon Alert", {"resource": parent.name, "status": "Firing"})
		return parent

	def _get_window(self, alerts: list[frappe._dict]) -> dict:
		"""From 30 min before the first alert, or 1 h before the end, to 15 min after the resolution or now.
		At most 7 days. Metrics, the Log viewer and the Overview charts open at it."""
		resolved = self.incident.resolved_at
		end = get_datetime(resolved) + timedelta(minutes=15) if resolved else now_datetime()
		first = min([get_datetime(alert.started_at) for alert in alerts] + [end - timedelta(hours=1)])
		start = max(first - timedelta(minutes=30), end - timedelta(days=7))
		return {"from": f"{start:%Y-%m-%d %H:%M:%S}", "to": f"{end:%Y-%m-%d %H:%M:%S}"}

	def _get_history(self, alerts: list[frappe._dict]) -> list[dict]:
		pairs = {(alert.rule, alert.resource) for alert in alerts if alert.rule and alert.resource}
		if not pairs:
			return []
		rows = frappe.get_all(
			"Beacon Alert",
			filters={
				"rule": ("in", sorted({rule for rule, _resource in pairs})),
				"resource": ("in", sorted({resource for _rule, resource in pairs})),
				"started_at": (">=", now_datetime() - timedelta(days=30)),
				"incident": ("!=", self.incident.name),
			},
			fields=["rule", "resource", "started_at", "incident", "incident.title as incident_title"],
		)
		history: dict[tuple[str, str], dict] = {}
		for row in rows:
			pair = (row.rule, row.resource)
			if pair not in pairs:
				continue
			started = get_datetime(row.started_at)
			entry = history.setdefault(
				pair, {"count": 0, "last_started_at": started, "days": set(), "incidents": {}}
			)
			entry["count"] += 1
			entry["last_started_at"] = max(entry["last_started_at"], started)
			entry["days"].add(started.date())
			if row.incident:
				incident = entry["incidents"].setdefault(
					row.incident,
					{"name": row.incident, "title": row.incident_title, "started_at": started},
				)
				incident["started_at"] = min(incident["started_at"], started)

		return [
			{
				"rule": rule,
				"resource": resource,
				"count": entry["count"],
				"last_started_at": entry["last_started_at"],
				"days": len(entry["days"]),
				"incidents": sorted(
					entry["incidents"].values(), key=lambda item: item["started_at"], reverse=True
				)[:3],
			}
			for (rule, resource), entry in sorted(
				history.items(), key=lambda item: item[1]["last_started_at"], reverse=True
			)
		]

	def _get_alerts(self) -> list[frappe._dict]:
		"""A firing alert shows its newest row."""
		alerts = self._load_alerts()
		for alert in alerts:
			if alert.status == "Firing" and (now := BeaconAlert.get_now(alert.name)):
				alert.update(value=now["value"], detail=now["detail"], affected=now["affected"])
		return alerts

	def _load_alerts(self) -> list[frappe._dict]:
		alert = frappe.qb.DocType("Beacon Alert")
		rule = frappe.qb.DocType("Beacon Alert Rule")
		resource = frappe.qb.DocType("Beacon Resource")
		return (
			frappe.qb.from_(alert)
			.left_join(rule)
			.on(rule.name == alert.rule)
			.left_join(resource)
			.on(resource.name == alert.resource)
			.select(
				alert.name,
				alert.title,
				alert.detail,
				alert.affected,
				alert.severity,
				alert.status,
				alert.started_at,
				alert.fired_at,
				alert.clean_since,
				alert.resolved_at,
				alert.value,
				alert.resolution,
				alert.region,
				alert.resource,
				rule.name.as_("rule"),
				rule.kind.as_("rule_kind"),
				rule.title.as_("rule_title"),
				rule.description.as_("rule_description"),
				rule.runbook_url,
				rule.scope_includes_descendants,
				rule.charts,
				Coalesce(resource.title, resource.resource_id).as_("resource_title"),
				resource.resource_id,
				resource.resource_type,
				resource.path,
				resource.url,
				resource.parent_resource,
			)
			.where(alert.incident == self.incident.name)
			.orderby(alert.started_at)
			.orderby(alert.name)
		).run(as_dict=True)
