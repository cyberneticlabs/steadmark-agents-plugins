# SteadMark tools

The tools describe their own inputs. This page adds what is easy to get wrong.

## Read

| Tool | Gives you | Remember |
|---|---|---|
| `get_context` | Who you act as, their roles, `writeMode`, `readScope` | Call it first |
| `list_frameworks` | Each framework, whether it was started, its progress | Use its `key` as `framework` in the other tools |
| `list_controls` | Controls with owner, status, counts and `controlRevision` | At most 100; `truncated: true` means there are more, so narrow with `query`. `mine: true` gives the person's own |
| `get_control` | Requirements with their id, text, state and `requirementRevision`, and the linked files | Files carry `requirementIds` and `evidenceRevision` only when changes are allowed |
| `list_people` | People with their id and roles | Needed for `ownerId` |
| `get_upload_status` | `open`, `staged`, `applied`, `rejected` or `expired` | `staged` is not evidence yet |

## Change

| Tool | Needs | Remember |
|---|---|---|
| `begin_evidence_upload` | 1 to 20 `requirementIds`, `fileName`, `sizeBytes`, `sha256` | Gives a command and a link that work once, for 30 minutes. A file the person adds through the link is added at once, with no separate approval |
| `set_evidence_links` | `evidenceId`, the complete `requirementIds`, `evidenceRevision` | Replaces every link of the file |
| `set_requirement_implementation` | `requirementId`, `implemented`, `requirementRevision` | Needs linked evidence |
| `report_control_status` | `controlId`, `status` | The person must own the control. `note` and `targetDate` (YYYY-MM-DD, not in the past) are optional, but see the rule below |
| `assign_control_owner` | `controlId`, `ownerId`, `controlRevision` | Only people who may assign owners |

A status report needs a `note` when the status is `failing`, or when it differs from the last report. The first report never needs one. `operating` also needs evidence that is not out of date.

## Revisions

A revision is the version you read. Send back the one you were given. A 409 means that someone changed the item since: read it again, check that the change still makes sense, and retry once.

## Limits

- 60 requests a minute for each connection. After a 429, wait until the next minute.
- A suggested change expires 24 hours after it was made.
