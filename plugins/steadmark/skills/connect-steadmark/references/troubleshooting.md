# When something goes wrong

Show the message as it is, then say what to do. "Owner or admin" means one in the person's organisation.

## On this computer

| Message contains | What to do |
|---|---|
| "is not connected on this computer" | Connect from SteadMark → AI agents → Connect |
| "connection key no longer works" | It was replaced, paused or removed. Reconnect; if it was paused, ask an owner or admin |
| "does not look like a SteadMark connection key", "key is incomplete" | Copy the whole command again from the Connect page |
| "needs a newer version of this program" | `npx -y @steadmark/mcp@latest update` |
| "was not found on this computer" | Install that AI app or its terminal command, then run the command again |
| "is not valid JSON, so it was left unchanged" | The person repairs that settings file, then runs the command again |
| "Could not reach" | Check the internet connection, then any company proxy or firewall |
| "Too many sign-ins" | Wait for the time it names |
| The tools are missing, but `status` is fine | Restart the AI app, then run the update command |

## From SteadMark

| Message contains | What to do |
|---|---|
| "is look only" | The person chose this when connecting. They can connect again with changes allowed |
| "lets agents read only" | The organisation's setting. An owner or admin can change it |
| "is never available to AI agents" | The person does it in SteadMark. There is no way around it |
| "you sent" with two revisions (409) | Someone changed it meanwhile. Read it again, check, retry once |
| Too many requests (429) | Wait a minute and ask for less at a time |
| A framework is not included in the plan | An owner or admin looks at the Plan page |
| The person has no role, or is not a member | An owner or admin gives them access under Team |

For anything else, do not guess. The person can open **AI agents** in SteadMark to see the state of the connection, or ask an owner or admin.
