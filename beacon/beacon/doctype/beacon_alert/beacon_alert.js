frappe.ui.form.on("Beacon Alert", {
	refresh(frm) {
		if (frm.doc.rule)
			frappe.db
				.get_value("Beacon Alert Rule", frm.doc.rule, "runbook_url")
				.then(({ message }) =>
					beacon.add_runbook_button(frm, message?.runbook_url)?.addClass("btn-primary")
				);
		if (frm.doc.incident)
			frm.add_custom_button(__("Open Incident"), () =>
				frappe.set_route("Form", "Beacon Incident", frm.doc.incident)
			);
		const now = frm.doc.__onload?.now;
		if (now?.detail && now.detail !== frm.doc.detail)
			frm.set_intro(
				__("Now: {0} (checked {1})", [
					frappe.utils.escape_html(now.detail),
					frappe.datetime.str_to_user(now.checked_at),
				]),
				"blue"
			);
		if (["Pending", "Firing"].includes(frm.doc.status)) beacon.add_silence_actions(frm);
	},
});
