# Week 3, Day 1: MCP tab in the Practice lab (web)

Page: Practice lab, tab "MCP" (`?tab=mcp`). Code: `src/pages/McpLab.tsx`, `src/lib/mcpApi.ts`, tab registered in `src/pages/LabHub.tsx`.

## How it was checked
- `npx tsc --noEmit` and `npm run build`: both pass.
- Backend: NOT the real one. A local stub (`D:/Temp/claude/mcp-stub/stub.cjs`, outside the repo) returns the agreed contract shapes (`GET /mcp/info`, `POST /mcp/call`), including a refusal for `role` / `top_k > 8`.
- Browser: Playwright with installed Chrome, Vite dev server in local mode, 375x812 and 1280x800, light and dark.
- States per size and scheme: initial, tools discovered (schema open), call result (raw request open), unsafe call refused, validation message, cited answer, offline.
- axe-core (wcag2a, 2aa, 21a, 21aa, 22aa, best-practice): 0 violations in all 28 runs (7 states x 4).
- Horizontal scroll (`scrollWidth <= innerWidth`): none in any run (the tab bar scrolls inside its own strip, as on the other tabs). Raw data: `results.json`.
- Console errors: 1 per run, the expected failed request in the offline state.

## Not proven
Real backend response shapes (result chunks, answer, error), real timing, real refusal wording, the exact Claude Desktop / Claude Code start command (`-m app.mcp_server` is a placeholder to confirm), keyboard order beyond what axe checks, Safari/Firefox, real phones, screen readers.
