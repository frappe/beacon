from __future__ import annotations

from datetime import timedelta

import frappe
from frappe.utils import now_datetime

from beacon.beacon.doctype.beacon_incident.beacon_incident import OPEN_STATUSES
from beacon.beacon.doctype.beacon_notification.beacon_notification import BeaconNotification
from beacon.core.incident.chat_message import ChatMessage

# After a day an open incident is no longer news in the chat, so the daily list keeps it in view.
OPEN_FOR = timedelta(days=1)


class OpenIncidents:
	"""The incidents that stay open for more than a day without an update."""

	@staticmethod
	def remind() -> None:
		"""Scheduled daily: post one table of the incidents open for more than a day with no update in that day,
		oldest first. An incident that someone works on needs no reminder."""
		now = now_datetime()
		updated = frappe.get_all(
			"Beacon Incident Update",
			# Beacon's own updates run as Administrator and are not work by a person.
			filters={
				"parenttype": "Beacon Incident",
				"posted_at": (">=", now - OPEN_FOR),
				"posted_by": ("!=", "Administrator"),
			},
			pluck="parent",
			distinct=True,
		)
		incidents = frappe.get_all(
			"Beacon Incident",
			filters={
				"type": "Incident",
				"status": ("in", OPEN_STATUSES),
				"creation": ("<", now - OPEN_FOR),
				"name": ("not in", updated or [""]),
			},
			fields=["name", "title", "severity", "status", "creation"],
			order_by="creation asc",
		)
		if not incidents:
			return

		BeaconNotification.queue(
			"Chat",
			f"📋 **Incidents open for more than a day with no update: {len(incidents)}.** Resolve each one or post an update.\n\n"
			+ ChatMessage.incident_table(incidents, now),
		)
