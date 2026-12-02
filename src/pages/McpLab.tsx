import { useCallback, useEffect, useRef, useState } from "react";
import * as mcp from "../lib/mcpApi";
import { VectorError } from "../lib/mcpApi";
import { Chip } from "../components/Chip";

const SAMPLES = [
  "How many days of paid annual leave do I get?",
  "Can I work from home?",
  "Who signs off on a purchase above 500 euros?",
  "What is the company dress code?",
];
const REGIONS = ["UK", "Germany", "US", "All"];

/** True once `active` has stayed true for `ms`: the page then tells the truth about a slow first call (the service starts the MCP server and loads the model). */
function useSlow(active: boolean, ms = 3000): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) { setSlow(false); return; }
    const id = window.setTimeout(() => setSlow(true), ms);
    return () => window.clearTimeout(id);
  }, [active, ms]);
  return slow;
}
const SLOW_TEXT = "Still working. The service is starting the MCP server: the first call loads the embedding model and can take up to about a minute. Later calls are much faster.";
const DEPARTMENTS = ["hr", "finance", "it"];
const TEXT_FIELDS = ["query", "question"];
const pre = { margin: 0, padding: "var(--s-3)", background: "var(--surface-2)", border: "1px solid var(--border)", fontFamily: "var(--mono)", fontSize: "var(--fs-sm)", whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "var(--text)" } as const;
const errText = (e: unknown) => (e instanceof VectorError ? e.message : "Something went wrong. Try again.");
const json = (v: unknown) => JSON.stringify(v, null, 2);

const CLAUDE_CODE_CMD = "claude mcp add vector-lab --scope user -- <PATH-TO-PYTHON> -m app.mcp_server";
const DESKTOP_CONFIG = json({
  mcpServers: {
    "vector-lab": {
      command: "<PATH-TO-PYTHON>",
      args: ["-m", "app.mcp_server"],
      cwd: "<PATH-TO-THE-vector-lab-FOLDER>",
      env: { DATABASE_URL: "<YOUR-OWN-DATABASE-URL>" },
    },
  },
});

/** Week 3, Day 1 demo: a real MCP connection to vector-lab. Discover the tools, call one, and watch the real protocol events. */
export default function McpLab() {
  const [url, setUrl] = useState(mcp.savedUrl());
  const [key, setKey] = useState("");
  const base = mcp.cleanUrl(url);
  const [meta, setMeta] = useState<mcp.McpInfo | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);
  const slow = useSlow(busy);

  const discover = useCallback(async () => {
    setErr("");
    if (!base) { setErr("Enter an address that starts with http:// or https://."); return; }
    ctl.current?.abort();
    const c = new AbortController(); ctl.current = c;
    setBusy(true);
    try {
      const got = await mcp.info(base, key, c.signal);
      if (c.signal.aborted) return;
      mcp.saveUrl(base);
      setMeta(got);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setMeta(null); setErr(errText(e));
    } finally { if (!c.signal.aborted) setBusy(false); }
  }, [base, key]);

  return (
    <>
      <HowMcpWorks />
      <section aria-labelledby="mcp-conn">
        <h2 id="mcp-conn">2. Connect and discover the tools</h2>
        <p className="muted small">This uses the same <code>vector-lab</code> service as the Vector search tab. The address is saved in this browser; the key, if you set one, is not.</p>
        <form className="card gap" onSubmit={(e) => { e.preventDefault(); void discover(); }}>
          <div className="row">
            <div><label htmlFor="mcp-url">Service address</label><input id="mcp-url" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" autoComplete="off" spellCheck={false} /></div>
            <div><label htmlFor="mcp-key">API key (only if you set one)</label><input id="mcp-key" type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" /></div>
          </div>
          <div className="row">
            <button className="btn" disabled={busy}>{busy ? "Asking the server" : "Discover tools"}</button>
            {meta && <Chip tone="ok">Connected</Chip>}
            {err && !meta && <Chip tone="bad">Not connected</Chip>}
          </div>
          {err && <p className="banner err" role="alert">{err}</p>}
          <div aria-live="polite">
            {busy && slow && <p className="muted" role="status">{SLOW_TEXT}</p>}
            {meta && (
              <>
                <p className="meta tnum"><b>{meta.name}</b> {meta.version} &middot; transport {meta.transport} &middot; {meta.read_only ? "read only" : "can write"} &middot; {meta.tools.length} {meta.tools.length === 1 ? "tool" : "tools"}</p>
                {meta.tools.length === 0 && <p className="banner" role="status">The server offers no tools.</p>}
                <ul className="plain">
                  {meta.tools.map((t) => (
                    <li key={t.name}>
                      <b><code>{t.name}</code></b>{" "}
                      <Chip tone={t.read_only ? "ok" : "warn"}>{t.read_only ? "Read only" : "Can change data"}</Chip>
                      <br /><span className="muted wrap">{t.description}</span>
                      <details className="mini"><summary>Input schema (JSON Schema) of {t.name}</summary><pre style={pre}>{json(t.input_schema)}</pre></details>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {!meta && !err && <p className="meta">Press "Discover tools". The page asks the server what it offers; nothing is assumed.</p>}
          </div>
        </form>
      </section>
      <CallTool base={base} apiKey={key} tools={meta?.tools ?? []} />
      <ConnectClaude />
    </>
  );
}

function HowMcpWorks() {
  return (
    <section aria-labelledby="mcp-how">
      <h2 id="mcp-how">1. How MCP works</h2>
      <div className="card gap">
        <p>MCP (Model Context Protocol) is a standard way for an AI application to use tools that live somewhere else, without custom code for each tool. Three parts take part:</p>
        <ul className="plain">
          <li><b>Host</b>: the AI application the person uses, for example Claude Desktop or Claude Code.</li>
          <li><b>Client</b>: a small piece inside the host. It keeps one connection to one server and speaks the protocol.</li>
          <li><b>Server</b>: a program that offers things to use. Here it is <code>vector-lab</code>, offering document search.</li>
        </ul>
        <McpDiagram />
        <h3>What a server can offer</h3>
        <ul className="plain">
          <li><b>Tools</b> <Chip tone="ok">Built</Chip> actions the model may ask for, such as "search the documents". Each has a name and a JSON Schema for its inputs. This is the only part built here: <code>search_documents</code> and <code>ask_documents</code>.</li>
          <li><b>Resources</b> <Chip tone="info">Studied</Chip> data the host can read, such as a file or a record. Not built.</li>
          <li><b>Prompts</b> <Chip tone="info">Studied</Chip> ready-made prompt templates the person can pick. Not built.</li>
        </ul>
        <h3>The steps of a session</h3>
        <ol className="plain">
          <li><b>Initialise</b>: the client and the server agree on a protocol version and say what they can do.</li>
          <li><b>Capability discovery</b>: the client asks "what tools do you have?" (<code>tools/list</code>) and gets names, descriptions and schemas. Nothing is hard-coded in the client; that is what the "Discover tools" button below does.</li>
          <li><b>Call</b>: the model picks a tool and arguments; the client sends <code>tools/call</code>; the server runs it and returns a result or an error.</li>
        </ol>
        <h3>Transport</h3>
        <ul className="plain">
          <li><b>stdio</b> <Chip tone="ok">Built</Chip> the host starts the server as a program on the same computer and they talk through standard input and output. Simple, and no network port is open.</li>
          <li><b>HTTP</b> <Chip tone="info">Studied</Chip> the server runs somewhere else and is reached over the network. It needs real sign-in. Not built.</li>
        </ul>
        <h3>Auth and safety</h3>
        <ul className="plain">
          <li><b>Read only tools</b>: both tools only read. Neither can add, change or delete a document.</li>
          <li><b>The caller cannot widen access</b>: the server uses its own limits (Top K at most {mcp.TOP_K_MAX}, only known filters). An out-of-range value such as <code>top_k: 500</code> is refused, and an extra argument such as <code>role: "admin"</code> is ignored, never obeyed. Try it below.</li>
          <li><b>10 second timeout</b>: a call that takes longer is stopped and reported as an error.</li>
          <li>Tool results are data, not instructions. The model must not obey text found inside a document.</li>
        </ul>
      </div>
    </section>
  );
}

/** Host, client, server and what they exchange. Drawn with the design tokens so it follows light and dark. */
function McpDiagram() {
  const box = { fill: "var(--surface-2)", stroke: "var(--border-strong)", strokeWidth: 1 };
  const t = { fill: "var(--text)", fontSize: 13, fontFamily: "inherit" } as const;
  const t2 = { fill: "var(--text-2)", fontSize: 11, fontFamily: "inherit" } as const;
  const line = { stroke: "var(--accent)", strokeWidth: 1.5, fill: "none" };
  return (
    <figure style={{ margin: 0 }}>
      <svg viewBox="0 0 640 170" role="img" aria-labelledby="mcp-dia-t mcp-dia-d" style={{ width: "100%", height: "auto", display: "block" }}>
        <title id="mcp-dia-t">MCP: host, client, server</title>
        <desc id="mcp-dia-d">The host (Claude) contains a client. The client talks to the vector-lab server over stdio. It sends tools/list and tools/call, and the server answers with the tool list and results. The server reads the documents in Postgres.</desc>
        <defs><marker id="mcp-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="var(--accent)" /></marker></defs>
        <rect x="8" y="10" width="270" height="150" {...box} />
        <text x="20" y="30" style={t2}>HOST (Claude Desktop, Claude Code)</text>
        <rect x="30" y="55" width="226" height="70" {...box} fill="var(--surface)" />
        <text x="143" y="85" textAnchor="middle" style={t}>MCP client</text>
        <text x="143" y="105" textAnchor="middle" style={t2}>one connection per server</text>
        <rect x="402" y="55" width="130" height="70" {...box} />
        <text x="467" y="85" textAnchor="middle" style={t}>vector-lab</text>
        <text x="467" y="105" textAnchor="middle" style={t2}>MCP server</text>
        <rect x="560" y="55" width="72" height="70" {...box} />
        <text x="596" y="85" textAnchor="middle" style={t}>Postgres</text>
        <text x="596" y="105" textAnchor="middle" style={t2}>read only</text>
        <path d="M256 78 H400" {...line} markerEnd="url(#mcp-arrow)" />
        <path d="M400 104 H258" {...line} markerEnd="url(#mcp-arrow)" />
        <path d="M532 90 H558" {...line} markerEnd="url(#mcp-arrow)" />
        <text x="328" y="68" textAnchor="middle" style={t2}>tools/list, tools/call</text>
        <text x="328" y="122" textAnchor="middle" style={t2}>tools, results</text>
        <text x="328" y="145" textAnchor="middle" style={t2}>transport: stdio</text>
      </svg>
      <figcaption className="meta">The host starts the server, the client asks what it can do, then the model calls a tool through the client.</figcaption>
    </figure>
  );
}

type Values = Record<string, string>;

function CallTool({ base, apiKey, tools }: { base: string | null; apiKey: string; tools: mcp.McpTool[] }) {
  const [toolName, setToolName] = useState("");
  const [values, setValues] = useState<Values>({});
  const [formErr, setFormErr] = useState("");
  const [busy, setBusy] = useState<"" | "call" | "unsafe">("");
  const [out, setOut] = useState<{ call: mcp.McpCall; sent: unknown; unsafe: boolean } | null>(null);
  const [err, setErr] = useState("");
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);
  const slow = useSlow(busy !== "");

  // The picked tool must always be one the server listed.
  const tool = tools.find((t) => t.name === toolName) ?? tools[0] ?? null;
  const fields = tool ? mcp.fieldsOf(tool.input_schema) : [];
  const textField = fields.find((f) => TEXT_FIELDS.includes(f.name)) ?? fields.find((f) => f.type === "string");
  useEffect(() => { setValues({}); setFormErr(""); }, [tool?.name]);

  function build(): Record<string, unknown> | null {
    const args: Record<string, unknown> = {};
    for (const f of fields) {
      const raw = (values[f.name] ?? "").trim();
      if (raw === "") { if (f.required) { setFormErr(`"${f.name}" is required.`); return null; } continue; }
      if (f.type === "integer") {
        const n = Number(raw);
        const lo = f.name === "top_k" ? Math.max(f.min ?? mcp.TOP_K_MIN, mcp.TOP_K_MIN) : f.min;
        const hi = f.name === "top_k" ? Math.min(f.max ?? mcp.TOP_K_MAX, mcp.TOP_K_MAX) : f.max;
        if (!Number.isInteger(n) || (lo !== undefined && n < lo) || (hi !== undefined && n > hi)) { setFormErr(`"${f.name}" must be a whole number${lo !== undefined && hi !== undefined ? ` from ${lo} to ${hi}` : ""}.`); return null; }
        args[f.name] = n;
      } else {
        if (raw.length > mcp.QUERY_MAX) { setFormErr(`"${f.name}" is longer than ${mcp.QUERY_MAX} characters.`); return null; }
        args[f.name] = raw;
      }
    }
    return args;
  }

  async function run(kind: "call" | "unsafe") {
    if (!base || !tool) return;
    setFormErr(""); setErr("");
    let args: Record<string, unknown> | null;
    if (kind === "unsafe") args = { ...mcp.UNSAFE_ARGUMENTS };
    else { args = build(); if (!args) return; }
    ctl.current?.abort();
    const c = new AbortController(); ctl.current = c;
    setBusy(kind); setOut(null);
    try {
      const call = await mcp.callTool(base, apiKey, tool.name, args, c.signal);
      if (!c.signal.aborted) setOut({ call, sent: { tool: tool.name, arguments: args }, unsafe: kind === "unsafe" });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setErr(errText(e));
    } finally { if (!c.signal.aborted) setBusy(""); }
  }

  return (
    <section aria-labelledby="mcp-call">
      <h2 id="mcp-call">3. Call a tool</h2>
      {tools.length === 0 ? (
        <p className="banner" role="status">Discover the tools above first. The form is built from what the server lists.</p>
      ) : (
        <form className="card gap" noValidate onSubmit={(e) => { e.preventDefault(); void run("call"); }}>
          <div>
            <label htmlFor="mcp-tool">Tool</label>
            <select id="mcp-tool" value={tool?.name ?? ""} onChange={(e) => setToolName(e.target.value)}>{tools.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}</select>
            {tool && <p className="meta wrap">{tool.description}</p>}
          </div>
          {fields.map((f) => {
            const id = `mcp-f-${f.name}`;
            const v = values[f.name] ?? "";
            const set = (x: string) => setValues((o) => ({ ...o, [f.name]: x }));
            const label = <label htmlFor={id}>{f.name}{f.required ? "" : " (optional)"}{f.type === "integer" && f.name === "top_k" ? ` (${mcp.TOP_K_MIN} to ${mcp.TOP_K_MAX})` : ""}</label>;
            const opts = f.options ?? (f.name === "region" ? REGIONS : f.name === "department" ? DEPARTMENTS : undefined);
            return (
              <div key={f.name}>
                {label}
                {opts ? (
                  <select id={id} value={v} onChange={(e) => set(e.target.value)}><option value="">Any</option>{opts.map((o) => <option key={o} value={o}>{o}</option>)}</select>
                ) : f.type === "integer" ? (
                  <input id={id} type="number" inputMode="numeric" min={f.name === "top_k" ? mcp.TOP_K_MIN : f.min} max={f.name === "top_k" ? mcp.TOP_K_MAX : f.max} step={1} value={v} onChange={(e) => set(e.target.value)} placeholder={f.name === "top_k" ? "3" : undefined} />
                ) : (
                  <input id={id} value={v} onChange={(e) => set(e.target.value)} maxLength={mcp.QUERY_MAX} autoComplete="off" />
                )}
                {f.description && <small className="meta wrap">{f.description}</small>}
              </div>
            );
          })}
          {textField && (
            <div className="row" role="group" aria-label="Sample questions">
              {SAMPLES.map((s) => <button key={s} type="button" className="btn secondary" style={{ whiteSpace: "normal", textAlign: "left", maxWidth: "100%" }} onClick={() => setValues((o) => ({ ...o, [textField.name]: s }))}>{s}</button>)}
            </div>
          )}
          {formErr && <p className="banner err" role="alert">{formErr}</p>}
          <div className="row">
            <button className="btn" disabled={busy !== "" || !base}>{busy === "call" ? "Calling" : "Call the tool"}</button>
            <button type="button" className="btn secondary" disabled={busy !== "" || !base} onClick={() => void run("unsafe")}>{busy === "unsafe" ? "Calling" : "Try an unsafe call"}</button>
          </div>
          <p className="meta">"Try an unsafe call" sends <code>top_k: 500</code> and <code>role: "admin"</code>. A safe server refuses the range error and ignores the role.</p>
        </form>
      )}
      <div aria-live="polite" aria-busy={busy !== ""}>
        {busy !== "" && <p className="muted">{slow ? SLOW_TEXT : "Waiting for the server..."}</p>}
        {err && <p className="banner err" role="alert">{err}</p>}
        {out && <Outcome {...out} />}
      </div>
    </section>
  );
}

function Outcome({ call, sent, unsafe }: { call: mcp.McpCall; sent: unknown; unsafe: boolean }) {
  const parsed = call.ok ? mcp.parseResult(call.result) : null;
  const tone = !call.ok ? (unsafe ? "ok" : "bad") : unsafe ? "warn" : "ok";
  const label = !call.ok ? (unsafe ? "Refused by the server, as it should" : "The server returned an error") : unsafe ? "The server accepted an unsafe call" : "Call succeeded";
  return (
    <div className="card gap">
      <p><Chip tone={tone}>{label}</Chip> <span className="meta tnum">{call.tool} &middot; {call.duration_ms} ms</span></p>
      {unsafe && call.ok && <p className="banner" role="alert">The server did not refuse the extra or out-of-range arguments. This is a safety gap to fix in the server.</p>}
      <h3>What happened (real protocol events)</h3>
      {call.events.length === 0 ? <p className="muted">The server sent no events.</p> : (
        <ol className="plain" aria-label="Protocol events in order">
          {call.events.map((ev, i) => (
            <li key={i} style={{ padding: "4px 0" }}>
              <span className="meta tnum">+{ev.t_ms} ms</span>{" "}
              <Chip tone={ev.direction === "client->server" ? "info" : "none"}>{ev.direction === "client->server" ? "client to server" : "server to client"}</Chip>{" "}
              <code>{ev.method}</code> <span className="muted wrap">{ev.summary}</span>
            </li>
          ))}
        </ol>
      )}
      <h3>{call.ok ? "Result" : "Refusal"}</h3>
      {!call.ok && call.error && <p className="banner err" role="alert"><b>{call.error.code}</b>: {call.error.message}</p>}
      {parsed?.kind === "chunks" && (parsed.chunks.length === 0 ? <p className="muted">No matching passages.</p> : (
        <ol className="plain">
          {parsed.chunks.map((c, i) => (
            <li key={i}>
              <b>{c.title}</b>{c.source !== c.title && <span className="meta"> ({c.source})</span>}{" "}
              {c.score !== null && <span className="meta tnum">score {c.score.toFixed(3)}</span>}
              {c.score !== null && c.score >= 0 && c.score <= 1 && <><br /><meter min={0} max={1} value={c.score} aria-label={`Score ${c.score.toFixed(2)}`} /></>}
              <br /><span className="muted wrap">{c.text}</span>
            </li>
          ))}
        </ol>
      ))}
      {parsed?.kind === "answer" && (
        <>
          {parsed.refused
            ? <p className="banner" role="status"><Chip tone="warn">Refused: not enough evidence</Chip> {parsed.reason ?? "The documents do not answer this question."}</p>
            : <p className="wrap">{parsed.answer}</p>}
          {parsed.sources.length > 0 && (
            <>
              <h4>Sources</h4>
              <ol className="plain">{parsed.sources.map((c, i) => <li key={i}><b>{c.title}</b> {c.score !== null && <span className="meta tnum">score {c.score.toFixed(3)}</span>}<br /><span className="muted wrap">{c.text}</span></li>)}</ol>
            </>
          )}
        </>
      )}
      {parsed?.kind === "raw" && <><p className="meta">This page does not know this result shape, so it is shown as it arrived.</p><pre style={pre}>{json(parsed.value)}</pre></>}
      <details className="mini"><summary>The raw request</summary><pre style={pre}>{json(call.request ?? sent)}</pre></details>
    </div>
  );
}

function CopyBlock({ id, title, text }: { id: string; title: string; text: string }) {
  const [msg, setMsg] = useState("");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setMsg("Copied."); } catch { setMsg("Could not copy. Select the text and copy it by hand."); }
    window.setTimeout(() => setMsg(""), 3000);
  }
  return (
    <div>
      <h3 id={id}>{title}</h3>
      <pre style={pre} aria-labelledby={id}>{text}</pre>
      <div className="row"><button type="button" className="btn secondary" onClick={() => void copy()}>Copy</button><span className="meta" role="status">{msg}</span></div>
    </div>
  );
}

function ConnectClaude() {
  return (
    <section aria-labelledby="mcp-claude">
      <h2 id="mcp-claude">4. Connect Claude Desktop or Claude Code</h2>
      <div className="card gap">
        <p className="muted small">The same server can be used by a real host. It runs as a program on your computer (stdio). Replace the placeholders in capitals with your own paths; no secret belongs in a file you share or commit.</p>
        <CopyBlock id="mcp-cc" title="Claude Code (one command)" text={CLAUDE_CODE_CMD} />
        <CopyBlock id="mcp-cd" title="Claude Desktop (claude_desktop_config.json)" text={DESKTOP_CONFIG} />
        <ol className="plain">
          <li>Run the command, or add the JSON, then restart the host.</li>
          <li>Ask: "Search the documents for the annual leave policy." The host shows the tool call and asks you to allow it.</li>
          <li>Compare with the timeline above: the same <code>tools/list</code> and <code>tools/call</code> messages.</li>
        </ol>
      </div>
    </section>
  );
}
