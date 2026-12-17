---
name: add-evidence
description: Add a file to SteadMark as evidence for a requirement, or change which requirements a stored file proves. Use when someone wants to upload, attach, submit or link evidence in SteadMark.
---

# Add evidence

1. Call `get_context` and read `writeMode`.
   - `read`: you cannot add evidence. Either this connection was set to look only, and the person can connect again with changes allowed, or the organisation allows looking only, and an owner or admin decides that. They can always add the file themselves in SteadMark. Stop here.
   - `propose`: what you add waits for the person's approval in SteadMark.
   - `direct`: it is added at once, as the person.
2. Find the requirement with `list_controls` and `get_control`. If more than one fits, ask. If they do not know which file to use, read [references/evidence-examples.md](references/evidence-examples.md).
3. Make sure you have the right file. Tell the person which file goes to which requirement and get their yes before sending it: the file leaves their computer. Accepted types: pdf, docx, xlsx, csv, png, jpg, jpeg, txt, up to 25 MB.
4. Get the file's exact size in bytes and its SHA-256, then call `begin_evidence_upload`. Never put the file's content in a tool call.
5. Run the command it returns, with the real path in quotes. If you cannot run commands, or the command is not found, give the person the link it returns; it works once, for 30 minutes.
6. Call `get_upload_status` and report that state:
   - `staged`: "Sent. It is waiting for your approval in SteadMark → AI agents → Proposals." It is not evidence yet.
   - `applied`: added.
   - `open`: the file has not arrived.
   - `rejected` or `expired`: say so, and offer to start again.

If SteadMark refuses the file, show its message as it is. Do not rename or convert a file to get past a check.

## Change what a stored file proves

`set_evidence_links` **replaces every link** of the file, including links to other controls and frameworks.

1. Call `get_control` and take that file's `requirementIds` and `evidenceRevision`.
2. If either is missing, stop and send the person to the file's page in SteadMark.
3. Add or remove only what was asked, keep every other id, and send the complete list with the revision.
4. If it answers 409, someone changed the file meanwhile: read it again and retry once.

For limits and what each tool needs, read [references/tools.md](references/tools.md).

Deleting evidence, and judging whether it is good enough, is for a person in SteadMark.
