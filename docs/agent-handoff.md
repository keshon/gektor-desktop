# Agent preview and integration notes

Run npm run dev in gektor-desktop and open /#agent on the printed URL. The production build uses LiveAgent. The preview has no RPC and loses its simulated state on reload. Use the sibling GGary checkout at [7b58203](https://github.com/keshon/ggary/commit/7b5820303d27e94175abb88ef38029f162fe0200) or later with Composer.submitWhileBusy and Spinner variant="dots" in both adapters. Build GGary assets before starting Desktop.

## Walkthrough

1. Open Probe timeout. WAIT under the composer means approval is pending. Click it for the event timeline. Stop cancels the turn. It does not approve the patch. Send a message to watch THINK, READ, TOOLS and STREAM. Enter clarifies and Ctrl/Cmd+Enter queues during a run.
2. While idle, enter /memory search probe. Compare both scopes. Edit, select Reject next save, save twice, confirm deletion and undo. Stale entry requires Refresh. Try /memory save use shorter replies and inspect the editable draft. Only /memory save --literal use shorter replies writes directly to fixture memory.
3. Open Settings from the sidebar. Set Temperature to 0, save, then compare with a blank override. Simulate a job in /processes to check blocked changes. Stop the job with confirmation.
4. Use /activity while idle to simulate failure and try /retry. Compare /usage with /spend. Exercise the local, missing account and sync error fixtures.

## Already shared with the live entry

- Answer.jsx renders Answer and UserTurn. Both expose copy and quote on hover, keyboard focus or touch. The quote event carries selected text or the message body. Append to the current draft and preserve line breaks. Keep attachments, author and timestamp outside the copied text.
- Dock.jsx and LiveDock.jsx use GGary Composer. With busy and submitWhileBusy enabled, Enter calls onSend and the button calls onStop. An approval queues input in LiveDock. The ask_user gate uses its own reply. Never turn a clarification into approval.
- Activity.jsx sits before Plan / Act and Steer. It uses GGary Spinner variant="dots" next to the phase. The circular meter belongs to context usage. LiveDock maps the current progress string and gate to presentation. Connect actual phases and reading counts before relying on the fallback WAIT. Keep the existing live Operator and SessionInfo until replacements are wired.
- WorkspacePanel.jsx owns layout. Launch.jsx has seven sections. Diagnostics.jsx combines activity with run statistics, model with context, and session with build info. Usage and API spend have separate controls. Import the views with their dependencies, including panel.css. Replace Preview labels and remove scenario selectors when wiring live data.

## Command map and integration seams

Paths below are relative to frontend/agent. These are UI inputs, not backend contracts. Keep previewState.js, simulation controls and timers out of the live entry.

- Preview.jsx and Dock.jsx own session selection, drafts and the active turn. commandHooks.jsx dispatches commands. CommandPanel.jsx routes the views. /help uses CommandList(run, reason). /history and /sessions use SessionSearch(rows, initial, choose). Supply actual search hits and load by stable session ID. Fixture search only covers the available titles and archived text.
- /new, /rename, /delete, /mode, /steering, /compact, /reference, /theme, /workflows, /quit use session and workspace actions. /details, /sys, /labels and /latest control the thread. /retry and /stop need the failed turn and current run respectively. /paste-image and /detach need model capabilities and ordered draft attachments. Preview close, compaction, fork and image handling are simulations.
- /memory uses Memory.jsx. Supply scoped entries, query, limit, canEdit, canUndo, busy, error and notice. Wire setQuery, onChange and onPrepare. Replace useMemory with authoritative revisions, permissions and undo availability. The fixture keeps one change including deletion.
- /settings and /profile share Launch.jsx. Supply profiles, active profile, workspace and blocked reason. Connect onSave, onRemove, onActivate and onWorkspace to validated operations. Refresh after restart. Never pass raw secrets to preview fixtures.
- /mcp uses Servers in Connections.jsx. Supply server rows, pending action, errors and change/connect callbacks. /tools and /permissions use Preferences with effective values and change callbacks. /processes uses Jobs with output and confirmed stop. Replace simulated status changes with actual results.
- /activity, /run, /status, /model, /about and /context use Diagnostics.jsx with kind, facts, stage, events, onSelect and close. Supply measured counters and timestamps, preserving unknown values. Activity.jsx takes stage, completed, total, startedAt in milliseconds, waiting and onOpen. LiveDock still opens the existing Operator. Live Settings still uses the existing live controls.
- /usage, /budget and /max-steps use Limits with usage, budget, steps and apply. /spend and /spend-sync use Spend with account state, onChange and onSync. Supply actual backend eligibility, freshness, pending and error states. Keep USD limits separate from token warnings and turn steps.

Run npm run check for the production frontend, JS and Go tests. Build with npm run build. This checks the production entry only. Exercise the developer preview separately.
