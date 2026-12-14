from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass
from typing import TYPE_CHECKING, Any

import frappe
from frappe.utils import now_datetime

from beacon.core.exceptions import SourceFetchError
from beacon.core.resource.registry import ResourceRegistry
from beacon.core.resource.tree import ResourceTree

if TYPE_CHECKING:
	from beacon.beacon.doctype.beacon_resource_source.beacon_resource_source import BeaconResourceSource

RESOURCE_STATUSES = ("Pending", "Active", "Suspended", "Terminated")

# A resource missing from this many good fetches in a row is Terminated.
MISSING_FETCHES_TO_TERMINATE = 2

MAX_URL_LENGTH = 1000


@dataclass(frozen=True)
class SourceRow:
	"""One resource as a Resource Source lists it."""

	resource_id: str
	resource_type: str
	parent_id: str
	title: str
	status: str
	url: str

	@classmethod
	def parse(cls, payload: Any) -> SourceRow:
		if not isinstance(payload, dict):
			raise SourceFetchError(f"A resource row is not an object: {payload!r}")

		values = {name: payload.get(name) or "" for name in cls.__dataclass_fields__}
		if not all(isinstance(value, str) for value in values.values()):
			raise SourceFetchError(f"A resource row has a field that is not a string: {payload!r}")

		row = cls(**values)
		if not row.resource_id or not row.resource_type:
			raise SourceFetchError(f"A resource row has no resource_id or resource_type: {payload!r}")
		if row.status not in RESOURCE_STATUSES:
			raise SourceFetchError(f"Resource {row.resource_id} has an unknown status {row.status!r}")
		if row.url and not row.url.startswith(("https://", "http://")):
			raise SourceFetchError(f"Resource {row.resource_id} has a URL that is not HTTP: {row.url!r}")
		if len(row.url) > MAX_URL_LENGTH:
			raise SourceFetchError(
				f"Resource {row.resource_id} has a URL longer than {MAX_URL_LENGTH} characters"
			)
		return row

	@property
	def row_hash(self) -> str:
		return hashlib.sha1(json.dumps(asdict(self), sort_keys=True).encode()).hexdigest()


@dataclass
class SyncResult:
	added: int = 0
	changed: int = 0
	removed: int = 0
	conflicts: int = 0


class ResourceSync:
	"""Applies the resource list of one source to the registry of its region."""

	def __init__(self, source: BeaconResourceSource):
		self.source = source
		self.region = source.region
		self.now = now_datetime()

	def apply(self, payload: dict) -> SyncResult:
		"""Write added and changed rows, and terminate missing rows."""
		rows = self._parse(payload)
		existing = {
			row.name: row
			for row in frappe.get_all(
				"Beacon Resource",
				filters={"region": self.region, "resource_type": ("!=", "Region")},
				fields=["name", "source", "status", "row_hash", "missing_fetches", "parent_resource"],
			)
		}
		result = SyncResult()
		listed, inserts, changes = set(), [], {}

		for row in rows:
			name = ResourceRegistry.make_name(self.region, row.resource_id)
			current = existing.get(name)
			if current and current.source != self.source.name:
				result.conflicts += 1
				continue

			listed.add(name)
			if not current:
				inserts.append((name, row))
			elif current.row_hash != row.row_hash or current.missing_fetches:
				changes[name] = self._get_changes(row, current)

		missing = {
			name: current
			for name, current in existing.items()
			if current.source == self.source.name and name not in listed and current.status != "Terminated"
		}
		for name, current in missing.items():
			changes[name] = {"missing_fetches": current.missing_fetches + 1}

		for name in self._get_removals(changes, existing):
			changes[name].update(status="Terminated", terminated_at=self.now, row_hash="", missing_fetches=0)

		self._insert(inserts, existing)
		self._set_parents(changes, rows, existing)
		frappe.db.bulk_update("Beacon Resource", changes)

		result.added, result.changed = len(inserts), len(changes)
		result.removed = sum(1 for fields in changes.values() if fields.get("status") == "Terminated")
		self.source.conflict_count = result.conflicts
		self.source.row_count = len(rows)

		ResourceTree(self.region).rebuild()
		return result

	def _parse(self, payload: dict) -> list[SourceRow]:
		resources = payload.get("resources") if isinstance(payload, dict) else None
		if not isinstance(resources, list) or not resources:
			raise SourceFetchError("The response has no resources.")

		rows = [SourceRow.parse(item) for item in resources]
		if len({row.resource_id for row in rows}) != len(rows):
			raise SourceFetchError("The response lists one resource_id more than once.")
		return rows

	def _get_changes(self, row: SourceRow, current: frappe._dict) -> dict:
		fields = {
			"resource_type": row.resource_type,
			"title": row.title,
			"status": row.status,
			"url": row.url,
			"row_hash": row.row_hash,
			"missing_fetches": 0,
		}
		if row.status == "Active" and current.status != "Active":
			fields["active_since"] = self.now
		if row.status == "Terminated" and current.status != "Terminated":
			fields["terminated_at"] = self.now
		return fields

	def _get_removals(self, changes: dict, existing: dict) -> set[str]:
		"""Names of checked resources that this list would terminate. A Suspended or Pending status is a state
		that the source reports on purpose, such as a sleeping VM, so it is not a removal."""
		return {
			name
			for name, fields in changes.items()
			if existing[name].status == "Active"
			and (
				fields.get("status") == "Terminated"
				or fields.get("missing_fetches", 0) >= MISSING_FETCHES_TO_TERMINATE
			)
		}

	def _insert(self, inserts: list[tuple[str, SourceRow]], existing: dict) -> None:
		rows = [
			{
				"name": name,
				"creation": self.now,
				"modified": self.now,
				"owner": "Administrator",
				"modified_by": "Administrator",
				"region": self.region,
				"source": self.source.name,
				"resource_id": row.resource_id,
				"resource_type": row.resource_type,
				"title": row.title,
				"status": row.status,
				"url": row.url,
				"row_hash": row.row_hash,
				"active_since": self.now if row.status == "Active" else None,
				"terminated_at": self.now if row.status == "Terminated" else None,
				"missing_fetches": 0,
			}
			for name, row in inserts
		]
		if rows:
			frappe.db.bulk_insert("Beacon Resource", list(rows[0]), [tuple(row.values()) for row in rows])
		existing.update({name: frappe._dict(parent_resource=None) for name, _ in inserts})

	def _set_parents(self, changes: dict, rows: list[SourceRow], existing: dict) -> None:
		"""Point each row at its listed parent. An unknown parent clears the link until Beacon knows it, so an
		old parent that ends cannot turn off the checks of a live resource."""
		orphans = 0
		for row in rows:
			name = ResourceRegistry.make_name(self.region, row.resource_id)
			if name not in existing:
				continue

			parent = ResourceRegistry.make_name(self.region, row.parent_id) if row.parent_id else None
			if parent and parent not in existing:
				orphans += 1
				parent = None
			if existing[name].parent_resource != parent:
				changes.setdefault(name, {})["parent_resource"] = parent

		self.source.orphan_count = orphans
