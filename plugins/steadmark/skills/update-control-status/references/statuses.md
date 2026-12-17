# What the statuses mean

## A requirement

| Field | Value | Meaning |
|---|---|---|
| `implementation` | `not-started` | Not marked as done |
| | `implemented` | Someone says it is done, with evidence linked |
| `verification` | `unverified` | Nobody has checked it yet |
| | `verified` | A person checked it |
| | `rejected` | A person checked it and sent it back |

Implemented is not verified. Never report one as the other.

## A control

| Field | Value | Meaning |
|---|---|---|
| `operatingStatus` | `not-started` | Not in use yet |
| | `implementing` | Being put in place |
| | `operating` | Works as intended. Needs evidence that is not out of date |
| | `failing` | Does not work as intended. Needs a note |
| `ownership` | `awaiting` | The owner has not accepted it yet |
| | `acknowledged` | The owner accepted it |
| | `disputed` | The owner says it is not theirs |
| `applicability` | `applicable` | It counts |
| | `exclusion-proposed` | Someone asked to leave it out; not decided yet |
| | `excluded` | It was decided that it does not apply. Skip it |

An empty `operatingStatus` means that the owner has not reported yet.

`requirementCounts` gives `inScope`, `implemented`, `verified`, `rejected` and `questioned` (a reviewer asked the owner something).

## Evidence

`evidenceFreshness` looks at the newest file of the control:

| Value | Meaning |
|---|---|
| `none` | No file |
| `current` | Valid, or it has no end date |
| `expiring` | Its end date is within 30 days |
| `expired` | Its end date has passed |

It is about the control, not each requirement: a control can be `current` and still have a requirement without a file.

## A suggested change

`pending` (waiting for the person), `applied`, `rejected`, `expired` (nobody decided within 24 hours) or `failed` (approved, but SteadMark could not apply it; show the reason).
