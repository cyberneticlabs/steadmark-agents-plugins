---
name: connect-steadmark
description: Connect this AI app to SteadMark, or fix, update or remove that connection. Use when the SteadMark tools are missing or failing, when a message says SteadMark is not connected or the connection key no longer works, or when the person asks to set up, update or disconnect SteadMark.
---

# Connect SteadMark

The person connects SteadMark themselves, with a command that only they should see. Your part is to explain the steps and to find out what is wrong.

## Never handle the key

The command from SteadMark contains a secret connection key (it starts with `smk1.`).

- Never ask for it, and never ask the person to paste the command into this chat.
- Never run that command for them, and never read `~/.config/steadmark-mcp/`.
- If a key appears in the chat, say so and tell them to reconnect the app in SteadMark, which makes that key useless.

## Connect

1. In SteadMark, open **AI agents → Connect** and choose this AI app.
2. Copy the command, paste it in a **separate terminal window** and press Enter.
3. Restart this AI app.

It needs Node.js 20 or newer. If the page says AI apps are turned off, an owner or admin of the organisation has to turn them on. If it says the request is waiting, an owner or admin has to approve it.

Then call `get_context` to check, and tell them who they are connected as and whether you may look only, suggest changes, or make changes.

## Find out what is wrong

These commands never show the key, so you may run them. App names: `claude-code`, `codex`, `claude-desktop`, `cursor`, `vscode`.

| To | Run |
|---|---|
| Check the connection | `npx -y @steadmark/mcp status --profile <app>` |
| Update it | `npx -y @steadmark/mcp@latest update` |
| Remove it from this computer | `npx -y @steadmark/mcp disconnect --app <app>` (ask first) |

- "not connected on this computer": follow Connect above.
- "no longer works": it was replaced, paused or removed in SteadMark. They reconnect, or ask an owner or admin if it was paused.
- Status is fine but the tools are missing: restart the AI app, then run the update command.
- Removing it here does not end the connection in SteadMark. They do that under **AI agents**.

For any other message, read [references/troubleshooting.md](references/troubleshooting.md). Show the message exactly as it is.
