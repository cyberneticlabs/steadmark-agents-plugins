---
name: update-control-status
description: Report how a SteadMark control is operating, or mark a requirement as implemented. Use when someone says a control ran, is working, has a problem or is done, or asks to update its status in SteadMark.
---

# Update a control

1. Call `get_context` and read `writeMode`.
   - `read`: you cannot change anything. Either this connection was set to look only, and the person can connect again with changes allowed, or the organisation allows looking only, and an owner or admin decides that. Offer the text for them to enter in SteadMark, and stop.
   - `propose`: each change waits for the person's approval in SteadMark.
   - `direct`: each change applies at once, as the person.
2. Find the control with `list_controls` (`mine: true`), then call `get_control`.

## Report how it is operating

Use `report_control_status`, for controls the person owns. Take the status and the note from what they told you. If they did not say how it is operating, ask; never work it out yourself. [references/statuses.md](references/statuses.md) says what each status means. A note is needed when the status is `failing` or differs from the last report. Add a target date only if they gave one.

## Mark a requirement implemented

Use `set_requirement_implementation` with the `requirementRevision` from `get_control`.

- It needs linked evidence. If there is none, use the `add-evidence` skill first.
- Only do it when the person says it is implemented. A file existing is not enough.

## Say what really happened

- `status: "proposed"`: "Nothing has changed yet. Approve it here:" followed by `approveAt`. Never call it done.
- `status: "applied"`: say what changed.
- 409: someone changed it meanwhile. Read it again, check that the change still makes sense, and retry once.
- Any other refusal: show the message as it is, and do not look for a way around it.

For limits and what each tool needs, read [references/tools.md](references/tools.md).

Verifying, reviewing, deciding exclusions, confirming the Statement of Applicability and closing findings are for a person in SteadMark.
