# GEKTOR Desktop

Run `start-desktop-agent.cmd`. Pick a saved session from `~/.gektor/sessions`
to open its workspace or choose a folder for a new session. The agent uses the local
GEKTOR process over stdio. The default backend is llama.cpp on port 9931.
Sampling, approvals and session storage belong to GEKTOR. Act allows changes
under the configured policy. Use Plan for read-only inspection.

```bat
start-desktop-agent.cmd -workspace "D:\Projects\my-app" -plan
build.cmd
build.cmd check
build.cmd dist
start-desktop-workflows.cmd
```

The launchers rebuild from source. Keep gektor, gektor-desktop and ggary side
by side. Install Go and Node.js. In ggary, install dependencies and run
`npm run assets`. Desktop installs its dependencies on first launch.
Use `npm ci` after lockfile changes. The shell equivalent is `bash build.sh`
with the same commands, including `start agent` and `start workflows`.

Check runs offline once dependencies are installed. On Windows, dist creates
`dist/gektor-desktop-windows-amd64` on x64. Keep both executables together.
The target machine needs WebView2 Runtime. It does not need Go, Node.js or
a source checkout.

## File review

Open the model and workspace menu or use `/permissions`. Select **Review file
changes** to ask before write_file, patch_file and move_file. This setting
lasts for the current Desktop launch. Shell commands follow separate rules.
Explicit launch rules still apply. For example, use
`start-desktop-agent.cmd -ask "patch_file=*,write_file=*,move_file=*"`.
Use `/help` for current commands. The session menu renames, pins, forks or
permanently deletes a saved session. Only deletion requires confirmation.

Use `/processes` to inspect output and stop a process started by this agent.
Stop running processes before switching folders or changing launch settings.
Use `/permissions` to check a tool and path against the current rules.

## Agent commands

Open Settings to select a launch profile. Duplicate a built-in profile before
saving edits. The selection lasts for this Desktop process. Saved profiles,
network proxy, memory, MCP servers and media preferences are shared with GEKTOR.
Blank sampling fields inherit server settings. Zero is an explicit value.

Use `/history query` to search saved conversations, `/memory` to manage facts,
and `/retry` to resume a failed turn. Drafts are held in memory while switching
sessions.

During a run, Enter sends a clarification. Click a pending message to edit
or remove it before the agent receives it. `/steering on` lets new input skip
tools that have not started. `/steering off` lets those tools proceed.
Desktop and TUI share this preference.

Tab or Ctrl/Cmd+Enter queues text for the next turn in this session. During
review, Enter also queues text. Use the review buttons to decide. Queued
tasks run in order after success. A draft, cancellation or failure pauses
the queue. Use **Run next** to continue. Closing Desktop discards the queue.

## Code map

- `cmd/build` builds the frontend, GEKTOR and the Wails v3 host.
- `cmd/desktop` embeds the generated UI and opens the window.
- `internal/desktop` owns the workspace, mode and allowed RPC calls.
- `internal/rpc` owns the GEKTOR child process and its streams.
- `frontend/agent` contains the live agent and browser preview.
- `frontend/workflow` contains the recipe editor preview.

## Browser prototype

`npm run dev` serves the [prototype](docs/prototype.md) on http://127.0.0.1:5198.
Workflow remains a preview in both hosts. Its mock runs never execute a recipe.
