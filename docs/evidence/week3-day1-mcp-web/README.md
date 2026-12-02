# Week 3, Day 1: MCP tab in the Practice lab (web)

Page: Practice lab, tab "MCP" (`?tab=mcp`). Code: `src/pages/McpLab.tsx`, `src/lib/mcpApi.ts`, tab registered in `src/pages/LabHub.tsx`.

## How it was checked
- `npx tsc --noEmit` and `npm run build`: both pass.
- Backend for the first pass (the sections above): NOT the real one. A local stub (`D:/Temp/claude/mcp-stub/stub.cjs`, outside the repo) returns the agreed contract shapes (`GET /mcp/info`, `POST /mcp/call`), including a refusal for `role` / `top_k > 8`.
- Browser: Playwright with installed Chrome, Vite dev server in local mode, 375x812 and 1280x800, light and dark.
- States per size and scheme: initial, tools discovered (schema open), call result (raw request open), unsafe call refused, validation message, cited answer, offline.
- axe-core (wcag2a, 2aa, 21a, 21aa, 22aa, best-practice): 0 violations in all 28 runs (7 states x 4).
- Horizontal scroll (`scrollWidth <= innerWidth`): none in any run (the tab bar scrolls inside its own strip, as on the other tabs). Raw data: `results.json`.
- Console errors: 1 per run, the expected failed request in the offline state.

## Real backend (the stub is no longer the only evidence)

Run against the REAL `vector-lab` service (branch `feature/practice-lab-mcp` of `fde-tracker-api`, uvicorn on port 8100, local pgserver Postgres 16 with pgvector 0.6.2, 12 sample documents loaded with `POST /assistant/sample`) and the real page (Vite dev server on port 5188). Scripts in `real/`: `real.cjs` (Playwright with installed Chrome). Screenshots and raw data: `real/` (`real/results.json`).

**What was proven**
- Discover tools, a search call (ranked chunks), an ask call with a cited answer ("30 days ... [1]", with its sources), an ask call that is refused ("not enough evidence"), the unsafe call (`top_k: 500`, `role: "admin"`) and the offline state all work end to end. `parseResult` shows the real shapes with no change: `{query, count, chunks:[{rank, doc_id, title, part, score, text}]}` and `{answer, refused, reason, cited, sources:[{n, doc_id, title, score, text}]}`. A refused answer still carries `sources`; the page shows the refusal banner.
- The unsafe call comes back as HTTP 200 with `ok: false` and `error.code = "tool_error"` (a plain message about `top_k` being over 8); the page shows "Refused by the server, as it should". The `role` argument is not an error: the server ignores it (identity comes from its environment), so the page copy now says "refuses the range error and ignores the role".
- CORS: the service allows only the origins in its list (5173, 4173, the live portal) plus `VECTOR_LAB_CORS`. The dev server here runs on 5188, so the service was started with `VECTOR_LAB_CORS=http://localhost:5188`; preflight from 5188 gets `access-control-allow-origin: http://localhost:5188`, and an unlisted origin (9999) gets 400. Not opened to `*`.
- CSP: `vercel.json` `connect-src` contains `http://localhost:8100` and `http://127.0.0.1:8100` (the same as the Vector search tab needs). Proven with the production build (`npm run build`) served on `http://localhost:4173` with the exact headers of `vercel.json` (a small static server, `prod.cjs`): Discover tools connected with no CSP or CORS message in the console.
- Timeouts: the page never aborts a request by itself (no client timeout); the service ends a call after 90 s (`VECTOR_LAB_MCP_HTTP_TIMEOUT_S`) and answers with an error the page shows. After 3 s of waiting the page now shows: "Still working. The service is starting the MCP server: the first call loads the embedding model and can take up to about a minute. Later calls are much faster." (state `1b-slow-hint`; it appeared on the cold start only).
- Real timings, click until the result is on screen: cold start (first Discover after the service started, the MCP server process and the model load) 6.9 s; afterwards discover 0.17 to 0.24 s, search 0.3 to 2.1 s, cited answer 0.4 to 1.8 s, refusal 0.3 to 1.8 s, unsafe call 0.13 to 0.46 s (4 browser runs, one machine, includes rendering and the machine's own noise). Without the session reuse added in the service every call took 8.3 to 9.2 s (measured with curl before the change).
- Rate limit: 12 MCP calls a minute per caller. Running two browser runs back to back hit it once (HTTP 429, page message "Too many calls in a short time"); the evidence run was repeated with `VECTOR_LAB_MCP_RATE=100`.
- axe-core (wcag2a, 2aa, 21a, 21aa, 22aa, best-practice): 0 violations in all 29 real-backend runs (8 states at 375 px light, 7 states in each of the other three runs: 375 dark, 1280 light, 1280 dark). No horizontal scroll in any run (`scrollWidth` 360 of 375 and 1265 of 1280, the rest is the scrollbar).
- Console: no CSP or CORS errors. The only errors are aborted font and module requests during page changes and the expected `ERR_UNSAFE_PORT` of the offline state (port 9).
- `npx tsc --noEmit` and `npm run build`: both pass.

**Mismatches found and fixed**
1. Page copy said an extra argument such as `role=admin` "is refused"; the real server ignores it and refuses only the range error. Copy fixed (`McpLab.tsx`).
2. No progress message for the 8 to 60 s start. Added after 3 s (`useSlow`), in the discover form and in the tool call area.
3. The MCP tools read the assistant store, not the store of the Vector search tab: `POST /documents/sample` leaves the MCP search at 0 chunks; the right call is `POST /assistant/sample` (documented in the backend runbook).
4. The dev origin 5188 was not in the service's CORS list: documented env var `VECTOR_LAB_CORS`.

## Not proven
Claude Desktop (not installed or tried), a real Claude conversation calling the tools, keyboard order beyond what axe checks, Safari/Firefox, real phones, screen readers, the hosted portal (https) calling a service on localhost (Chrome private network access prompt), long waits of 30 to 60 s in the browser (only 7 s cold was seen here), the 429 message on screen (seen in the service log and by the status code, no screenshot).
