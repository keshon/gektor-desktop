# Agent UI handoff - Desktop and GGary

Design and build interactive fixtures for the remaining Agent capabilities in
the browser preview at /#agent. Keep the approved layout, typography, spacing
and English copy style. Start with memory as a complete vertical slice.
Leave the live connection to the GEKTOR integrator.

## Working agreement

- Read docs/prototype.md. Compare frontend/agent/Preview.jsx and Dock.jsx
  against LiveAgent.jsx, LiveDock.jsx, Operator.jsx, SessionInfo.jsx and
  frontend/Navigation.jsx. Extend the existing components where possible.
  Give the live integrator importable views with props and callbacks.
- Use ../gektor/internal/tui/agent/commands.go as the behavior checklist
  (39 commands at 6d50d212). Check the handlers as well as the names.
  Preserve Desktop extras such as pin, fork, inspector and workspace switching.
- One action per behavior. Slash commands, menus and buttons open the same
  view with the same selection. Keep the thread and draft intact. Prefer
  existing menus, inspector and inline controls. Avoid stacked dialogs.
- Use GGary tokens and primitives. If a reusable behavior is missing, put it
  in GGary core with React and Svelte parity and tests. Keep GEKTOR rules
  and copy in Desktop. No new UI framework or parallel design system.
- Keep fixtures in memory. No Go, RPC, Wails, live command dispatch, real
  credentials, external calls, process control or writes to user data.
  Never simulate success in live mode. Leave Workflow untouched.

## 1. Memory

Follow agent/memory.go and the save branch of agent/commands.go.

- /memory opens a searchable list. /memory search <query> preloads it.
  Show scope and readable text, with metadata in details. Distinguish global
  and workspace entries from archived conversation and session search.
- Select, inspect, edit, cancel, save, confirm deletion, undo and refresh.
  Preserve query and position. Show unavailable undo, stale entry, rejected
  save and busy states. Preserve unsaved text on failure. Use limits and
  permissions supplied by the caller.
- /memory save <request> prepares an editable agent request in the composer.
  Do not auto-send it. /memory save --literal <text> saves the supplied text
  directly. Make the distinction clear at the point of action.
- Acceptance walkthrough: search two scopes, edit one result, fail once,
  retry, delete, undo, then prepare an agent request without sending it.

## 2. Commands and thread

- /help lists commands, arguments and disabled reasons. Enter runs immediate
  actions or prepares arguments. Escape returns focus without losing a draft.
- /history [query] searches saved sessions and opens the matching conversation.
  Reuse /sessions navigation. Keep Timeline for the current thread.
- /details cycles collapsed, expanded and hidden thinking. /sys and /labels
  toggle their own content independently. /latest jumps to the end.
- /retry targets only the last failed turn. Show the prior failure and keep
  unrelated draft text. /stop cancels a turn. /quit requests window close.
  Show the consequence for an active turn or managed processes.
- /paste-image and clipboard paste share draft thumbnails. /detach N removes
  the numbered image. Cover multiple images, invalid index, empty clipboard
  and unsupported vision. Preserve file references and text.
- Exercise existing /new [task], /rename [title], /delete, /mode, /steering,
  /compact, /reference [dir], /theme and /workflows. Verify argument handling,
  confirmation, keyboard focus and availability during runs and approvals.

## 3. Settings and connections

- /profile and /settings share the launch editor. Follow ../gektor/internal/tui/
  profile_management.go, launch_profiles.go and settings/catalog.go for fields,
  actions and defaults. Show active vs draft, save, discard, validation and
  restart requirements. Unset sampling inherits server values, including when
  zero is a valid explicit override. Keep secrets masked.
- /mcp manages servers, beyond the tool catalog. Follow agent/mcp.go for
  list, details, add, edit, import from file or JSON, enable, disable, connect,
  reconnect, disconnect and confirmed removal. Show configured vs connected,
  available tools, pending action, invalid import and connection failure.
- /tools exposes toolsets, lazy loading and executable preferences.
  /permissions shows policy, effective checks and file review. Keep approval
  of a specific action separate. /processes shows output and confirmed stop.
  Reuse existing controls. Test blocked settings changes with a running job.

## 4. Usage and diagnostics

- /usage and /budget tokens|off show session totals and a token warning.
  /max-steps N is a separate step limit, zero means unlimited.
  /spend and /spend-sync open one API account and USD limit view.
  Cover local backend, no account, pending sync, stale data and sync failure.
  Follow ../gektor/internal/tui/appearance.go and zz_spend_test.go.
- Use a shared facts view with distinct content. /model shows backend and
  model, /context shows window, usage, cache and estimates, /run shows turn
  counters and timings, /activity shows events, /status summarizes current
  state, /about shows build information. Distinguish unavailable from zero.

## Handoff back to integration

Run npm run build and the relevant GGary checks. Exercise light and dark,
narrow and wide windows, keyboard-only navigation, long paths, Russian text,
empty, busy and error states. Verify the live entry still builds.
Return screenshots, fixture entry points, a short command-to-view checklist
and the props, events and missing backend data for each view. Mark preview-only
behavior explicitly. No speculative backend contracts.
