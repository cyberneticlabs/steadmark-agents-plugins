# What the helper sends

The contract between this program and SteadMark. Change it only together with SteadMark.

## Connection key

`smk1.` followed by base64url JSON:

| Field | Meaning |
|---|---|
| `c`, `s` | client id and client secret of this person's connection |
| `t` | address that issues access tokens |
| `m` | address of SteadMark's MCP server |
| `l` | label, for example "Sam · Cursor" |

Addresses must be `https`, or `http` on the same computer. A key with another number after `smk` is refused with the update command.

## Requests

Every request carries `User-Agent: steadmark-mcp/<version>`.

| Request | Body | Answer |
|---|---|---|
| `POST <t>` | JSON `{ grant_type: "client_credentials", client_id, client_secret }` | `{ access_token, expires_in }`. A 401 means the key no longer works |
| `POST <m>` with `Authorization: Bearer` | one JSON-RPC message | JSON-RPC; `202` for a notification |
| `PUT <m>/uploads/<ticket>` with `Authorization: Bearer` | the file's bytes, `application/octet-stream` | JSON describing the upload |

- A `401` from SteadMark gets a new access token once. A `429` waits for `Retry-After`, at most 60 seconds, twice.
- A refusal is `{ error, message }`. The helper passes `message` on unchanged, with the HTTP status and `error` as `data.status` and `data.reason`.

## Settings written to AI apps

A server named `steadmark`: the current Node.js, running `~/.config/steadmark-mcp/bin/steadmark-mcp.mjs bridge --profile <app>`.

The one-click buttons start `bridge` with the key in `STEADMARK_KEY`. Each such key is taken once; its SHA-256 is remembered so that an old one cannot replace a newer key.
