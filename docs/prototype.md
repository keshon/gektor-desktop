# Prototype walkthrough

Use the sibling GGary checkout referenced by package.json. Run npm run assets there, then npm ci and npm run dev here. Use npm run build for the production entry. The preview uses React. Keep shared behavior in GGary core and expose it through both React and Svelte.

| Route | Entry points | Check before replacing fixtures |
| --- | --- | --- |
| /#agent | agent/Preview.jsx, Navigation.jsx, History.jsx, Dock.jsx | Session menus, approval, Timeline navigation, inspector toggle and focus return |
| /#reading-ru | Reading.jsx, Answer.jsx | Long prose, tables and code at narrow widths |
| /#streaming | StreamingDemo in agent/Preview.jsx | Thinking, pause, resume and replay. revealText paces a complete fixture. Feed actual incremental text from the runtime separately and cancel stale runs on session changes. |
| /?recipe=blank#workflows | Workflows.jsx, RecipeCanvas.jsx, GraphPanels.jsx, Bench.jsx | Add an HTTP request, transform the response, write an artifact and inspect each result |
| /?recipe=newsroom#workflows | stress.js, workflowModel.js | Switch scenarios, inspect a failed branch, move groups, toggle ports and zoom in both directions |

Replace simulate in workflowModel.js with an adapter for execution events. Validate port names, types and ordering against the runtime before persisting recipes. The editor stores drafts and run history in localStorage. Keep positions and groups separate from executable parameters. Do not treat mock approval state as authorization.

camera.js owns wheel easing. cables.js chooses routes around the editor's card bounds. GGary supplies curve geometry, graph checks, grid scaling, DataTree and thread navigation. Avoid subscribing the entire editor to camera frames.

Check the three-column layout at 1440px, the collapsed inspector at 1024px and the conversation alone at 390px. Long patches scroll within Diff. The composer stays visible while the thread scrolls.

## Long-session walkthrough

- Probe timeout is the interactive fixture. Search the sidebar to stress the saved-session list. Other entries are lightweight previews with independent in-memory drafts.
- Timeline filters jump to delegated calls, failures and reviews. The arrow beside a tool opens the inspector. Use Escape to close it. Review patch returns to the pending decision.
- Type / or @ to browse the TUI command snapshot or workspace fixtures. Arrow keys move, Tab accepts, Escape dismisses. See the [Agent walkthrough and integration notes](agent-handoff.md) for all 39 local command previews.
- During the simulated run, Enter records a pending clarification and Ctrl/Cmd+Enter queues the draft. Click a queued message to restore it. Nothing is delivered to a backend.
- Apply or decline the patch to simulate an idle session. Use the model widget to change workspace or add an absolute read-only path. Paths are labels only. Refresh resets the mockup.

Sessions are grouped by workspace. Search expands matching folders temporarily.
On small screens open Sessions from the header. The amber mark links the current
session and its pending review. Use Timeline to find a turn, a child agent,
a failed call or a review. Back to reading restores the previous scroll anchor.
Summary collapses call groups, Standard opens failures and Detailed opens all groups.
