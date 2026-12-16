# SteadMark for AI apps

Use SteadMark from the AI app you already have. Ask it what is missing for your next audit, hand it a file as evidence, or have it draft an update for you to approve.

> **Preview.** This package is not on npm yet, so the commands below do not work yet.

## Connect

1. In SteadMark, open **AI agents → Connect** and choose your AI app.
2. Copy the command it shows, paste it in your terminal and press Enter.
3. Restart the AI app and ask it: *"What can you do in SteadMark?"*

You need [Node.js](https://nodejs.org) 20 or newer, and an owner or admin who has turned on AI apps for your organisation.

Works with Claude Code, Codex, Claude Desktop, Cursor and VS Code. Web and mobile AI apps (claude.ai, ChatGPT) cannot connect yet.

## What to ask

- "Which of my controls still need evidence?"
- "Add this file as evidence for control A.5.1."
- "Report that my access review ran as planned this month."

Your AI app acts as you and can never do more than you can. Your organisation decides whether it may only look, suggest changes for you to approve, or make changes directly. Verifying, reviewing and deleting always stay with a person in SteadMark.

## Skills and plugins (optional)

They teach your AI app the usual SteadMark tasks: connecting, finding missing evidence, adding evidence and updating a control. Claude Code also gets `readiness-reviewer`, an agent that gives a read-only overview before an audit.

**Claude Code**

```
claude plugin marketplace add cyberneticlabs/steadmark-mcp
claude plugin install steadmark@steadmark
```

**Codex**

```
codex plugin marketplace add cyberneticlabs/steadmark-mcp
codex plugin add steadmark@steadmark
```

**Other apps:** `npx -y @steadmark/mcp install-skills <folder your app reads skills from>`

The plugin does not connect SteadMark by itself: you still run the command from the Connect page once.

## Everyday commands

| To | Run |
|---|---|
| Update | `npx -y @steadmark/mcp@latest update` |
| Check a connection | `npx -y @steadmark/mcp status --profile claude-code` |
| Remove it from this computer | `npx -y @steadmark/mcp disconnect --app claude-code` |

App names: `claude-code`, `codex`, `claude-desktop`, `cursor`, `vscode`. Removing it here does not end the connection in SteadMark: do that under **AI agents**.

## If something goes wrong

| You see | Do this |
|---|---|
| "SteadMark is not connected on this computer" | Open AI agents → Connect and run the command it shows |
| "This connection key no longer works" | It was replaced, paused or removed. Reconnect from the same page |
| "… was not found on this computer" | Install the AI app, or its terminal command, then run the command again |
| "… is not valid JSON, so it was left unchanged" | Fix or remove that settings file, then run the command again |
| The app stopped starting SteadMark after a Node.js change | Run the update command |

## For your IT team

- **What runs.** One JavaScript file with no dependencies. The AI app starts it on the person's computer, and it passes messages to SteadMark over HTTPS. The tools, permissions and approvals are on SteadMark's side.
- **What is stored.** `~/.config/steadmark-mcp/<app>.json` holds that person's key and a short-lived access token. `~/.config/steadmark-mcp/bin/` holds a copy of this program. On macOS and Linux only that user account can read them (folder 0700, file 0600). On Windows they have the protection of the user's profile folder and nothing more.
- **What leaves the computer.** Requests from the AI app to SteadMark, and files the person chooses to upload. There is no usage tracking. What the AI app does with SteadMark's answers is governed by your agreement with its vendor.
- **The key in the terminal.** The one-line command contains the key, so it stays in the terminal's history. To avoid that, run `npx -y @steadmark/mcp connect --app <app>` without a key and paste it when asked; it is not shown.
- **The key in app settings.** The "Add to Cursor" and "Add to VS Code" buttons store the key in that app's settings.
- **If a key may have leaked.** Reconnect or remove the app in SteadMark → AI agents. SteadMark refuses the old connection at once.
- **What it sends** is described in [docs/protocol.md](docs/protocol.md).

## Development

`npm test` runs everything against a stand-in server, with no account needed. `npm run check:package` checks what would be published.
