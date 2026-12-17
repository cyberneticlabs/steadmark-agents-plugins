# SteadMark for AI apps

Use SteadMark from the AI app you already have. Ask it what is missing for your next audit, hand it a file as evidence, or have it draft an update for you to approve.

> **Preview.** This package is not on npm yet, so commands that start with `npx` do not work yet. Until then, [let your AI app set it up](#let-your-ai-app-set-it-up) or [install from source](#install-from-source) yourself.

## Connect

1. In SteadMark, open **AI agents → Connect** and choose your AI app.
2. Copy the command it shows, paste it in your terminal and press Enter.
3. Restart the AI app and ask it: *"What can you do in SteadMark?"*

You need [Node.js](https://nodejs.org) 20 or newer, and an owner or admin who has turned on AI apps for your organisation.

Works with Claude Code, Codex, Claude Desktop, Cursor and VS Code. Web and mobile AI apps (claude.ai, ChatGPT) cannot connect yet.

## Let your AI app set it up

For an AI app that can run commands, such as Claude Code, Codex or Cursor. Paste this into it:

```text
Set up SteadMark for me in this AI app.
Source: https://github.com/cyberneticlabs/steadmark-agents-plugins

Rules:
- My SteadMark connection key (it starts with "smk1.") is a secret. Never ask for
  it, never run a command that contains it, and never read ~/.config/steadmark-mcp/.
- Commands that start with "npx -y @steadmark/mcp" do not work yet, even if a skill
  mentions them. Use "node <folder>/steadmark-mcp.mjs" instead.
- If a step fails, show me the exact message and stop.

Steps:
1. Check that git and Node.js 20 or newer are installed.
2. Clone the source into a "steadmark-agents-plugins" folder in my home folder. If it
   is already there, run "git pull" in it. Then run "npm ci" and "npm run build" there.
3. Install the skills.
   - Claude Code: claude plugin marketplace add cyberneticlabs/steadmark-agents-plugins
     then: claude plugin install steadmark@steadmark
   - Codex: codex plugin marketplace add cyberneticlabs/steadmark-agents-plugins
     then: codex plugin add steadmark@steadmark
   - Another app: node <folder>/steadmark-mcp.mjs install-skills <the folder this app
     reads skills from>. If it says skills are already there, ask me before using --force.
4. Do not connect it yourself. Give me this command with the real full path, to run in
   a separate terminal window:
     node "<folder>/steadmark-mcp.mjs" connect --app <app>
   where <app> is claude-code, codex, claude-desktop, cursor or vscode. If this app is
   not one of these, show me "Set it up by hand" in the README instead.
   Tell me to open SteadMark, go to AI agents > Connect, choose this app, copy only the
   part of the command that starts with "smk1.", and paste it when the terminal asks.
5. Tell me to restart this app and then ask: "What can you do in SteadMark?"
```

Your AI app does everything except the key: you paste that yourself in step 4, so it never appears in the chat.

## Install from source

You need [Git](https://git-scm.com) and Node.js 20 or newer.

1. Download and build the program:

   ```
   git clone https://github.com/cyberneticlabs/steadmark-agents-plugins.git
   cd steadmark-agents-plugins
   npm ci
   npm run build
   ```

2. In SteadMark, open **AI agents → Connect** and choose your AI app. From the command it shows, copy only the connection key: the part that starts with `smk1.`
3. Connect your AI app, and paste the key when asked. It is not shown.

   ```
   node steadmark-mcp.mjs connect --app claude-code
   ```

   Use `codex`, `claude-desktop`, `cursor` or `vscode` for another app.
4. Restart the AI app.

The program copies itself to `~/.config/steadmark-mcp/bin/`, so you may delete the downloaded folder afterwards. To update, download and build it again, then run `node steadmark-mcp.mjs update`.

## Set it up by hand with `STEADMARK_KEY`

For an AI app that is not in the list but can start a local MCP server. Install from source up to step 2, then add this to the app's MCP settings:

```json
{
  "mcpServers": {
    "steadmark": {
      "command": "node",
      "args": ["/full/path/to/steadmark-agents-plugins/steadmark-mcp.mjs", "bridge", "--profile", "my-app"],
      "env": { "STEADMARK_KEY": "<your connection key, starting with smk1.>" }
    }
  }
}
```

| Setting | Meaning |
|---|---|
| `STEADMARK_KEY` | Your connection key from **AI agents → Connect** |
| `--profile` | A name you choose for this app: letters, digits, `-` and `_` |

- Keep the downloaded folder: the app starts the program from there.
- The key is stored on your computer the first time the app starts SteadMark. After that you can take `STEADMARK_KEY` out of the settings.
- To replace the key, put the new one in `STEADMARK_KEY` and restart the app.
- To remove it, take `steadmark` out of the app's settings and delete `~/.config/steadmark-mcp/my-app.json`.

**The key is a secret.** Anyone who has it can use SteadMark as you. Never commit it, share it or paste it into a chat.

## What to ask

- "Which of my controls still need evidence?"
- "Add this file as evidence for control A.5.1."
- "Report that my access review ran as planned this month."

Your AI app acts as you and can never do more than you can. Your organisation decides whether it may only look, suggest changes for you to approve, or make changes directly. Verifying, reviewing and deleting always stay with a person in SteadMark.

## How a change works

Unless your organisation chose otherwise, your AI app only suggests changes:

1. You ask for something, for example "mark A.5.1 as implemented".
2. Your AI app sends the suggestion and gives you a link. Nothing has changed yet.
3. You approve or reject it in **SteadMark → AI agents → Proposals**.
4. Once approved, it is applied and recorded under your name.

A suggestion that nobody approves expires after 24 hours.

## Tools

| Tool | What it does | Changes something |
|---|---|---|
| `get_context` | Says who you are connected as and what the app may do | No |
| `list_frameworks` | Lists your frameworks and their progress | No |
| `list_controls` | Lists controls, all you can see or only your own | No |
| `get_control` | Shows one control, its requirements and its evidence | No |
| `list_people` | Lists people and their roles | No |
| `get_upload_status` | Says whether an uploaded file has arrived and was approved | No |
| `begin_evidence_upload` | Starts adding a file as evidence | Yes |
| `set_evidence_links` | Changes which requirements a file proves | Yes |
| `set_requirement_implementation` | Marks a requirement as implemented, or not | Yes |
| `report_control_status` | Reports how a control you own is working | Yes |
| `assign_control_owner` | Makes someone the owner of a control | Yes |

## Good to know

- **Files:** pdf, docx, xlsx, csv, png, jpg, jpeg and txt, up to 25 MB each. SteadMark checks every file for viruses before storing it.
- **Evidence content:** through SteadMark, your AI app sees the names of stored files, and their descriptions if your organisation allows it. It never gets what is inside them.
- **Limits:** 60 requests a minute for each connection, and 100 controls in one list.
- **Never possible from an AI app:** deleting evidence, verifying or reviewing a requirement, deciding exclusions, confirming the Statement of Applicability and deciding findings.

## Skills and plugins (optional)

They teach your AI app the usual SteadMark tasks. You do not have to name them: just ask.

| Skill | Helps with |
|---|---|
| `connect-steadmark` | Connecting, updating, and finding out why it does not work |
| `find-evidence-gaps` | What is missing, and what to do first |
| `add-evidence` | Adding a file, or changing what it proves |
| `update-control-status` | Reporting how a control is working, or marking a requirement as implemented |

Claude Code also gets `readiness-reviewer`, an agent that gives a read-only overview before an audit.

**Claude Code**

```
claude plugin marketplace add cyberneticlabs/steadmark-agents-plugins
claude plugin install steadmark@steadmark
```

**Codex**

```
codex plugin marketplace add cyberneticlabs/steadmark-agents-plugins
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
- **The key in app settings.** The "Add to Cursor" and "Add to VS Code" buttons store the key in that app's settings. So does a set-up by hand with `STEADMARK_KEY`, until the person takes it out.
- **If a key may have leaked.** Reconnect or remove the app in SteadMark → AI agents. SteadMark refuses the old connection at once.
- **What it sends** is described in [docs/protocol.md](docs/protocol.md).

## Versions

The version on your computer stays as it is until you run the update command. Plugins update separately: `claude plugin update steadmark@steadmark` in Claude Code, `codex plugin marketplace upgrade steadmark` in Codex. [CHANGELOG.md](CHANGELOG.md) lists what changed.

## Development

The program is written in TypeScript in `src/steadmark-mcp.mts`. Run `npm ci` once, then `npm run build` compiles it to `steadmark-mcp.mjs`, the one file that is published. That file is not in git.

`npm test` builds it and runs everything against a stand-in server, with no account needed. `npm run check:package` checks what would be published.
