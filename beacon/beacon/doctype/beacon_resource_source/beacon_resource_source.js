frappe.ui.form.on("Beacon Resource Source", {
	refresh(frm) {
		if (frm.is_new()) return;
		if (frm.doc.last_error) frm.set_intro(frm.doc.last_error, "red");
		beacon.add_action(
			frm,
			__("Fetch Now"),
			"sync",
			null,
			async (result) => {
				beacon.show_fields(__("Fetch result"), result);
				await frm.reload_doc();
			},
			{ standalone: true }
		);
	},
});
