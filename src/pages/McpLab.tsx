import { useCallback, useEffect, useRef, useState } from "react";
import * as mcp from "../lib/mcpApi";
import { VectorError } from "../lib/mcpApi";
import { Chip } from "../components/Chip";

const SAMPLES = [
  "How many days of paid annual leave do I get?",
  "Can I work from home?",
  "Who signs off on a purchase above 500 euros?",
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
const SLOW_TEXT = "Still working. The first call starts the MCP server and loads the model: up to a minute. Later calls are fast.";
const DEPARTMENTS = ["hr", "finance", "it"];
const TEXT_FIELDS = ["query", "question"];
const pre = { margin: 0, padding: "var(--s-3)", background: "var(--surface-2)", border: "1px solid var(--border)", fontFamily: "var(--mono)", fontSize: "var(--fs-sm)", whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "var(--text)" } as const;
const errText = (e: unknown) => (e instanceof VectorError ? e.message : "Something went wrong. Try again.");
const json = (v: unknown) => JSON.stringify(v, null, 2);
/** Two columns when there is room, one on a phone. */
const twoCols = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: "var(--s-4)", alignItems: "start" } as const;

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

/** The first sentence of a tool description, so each tool card stays short. */
function oneLine(text: string): string {
  const m = /^.*?[.!?](?=\s|$)/.exec(text.trim());
  return m ? m[0] : text;
}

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
      <Intro />
      <section aria-label="Connection">
        <form className="card" style={{ padding: "var(--s-3) var(--s-4)" }} onSubmit={(e) => { e.preventDefault(); void discover(); }}>
          <div className="row" style={{ alignItems: "flex-end", gap: "var(--s-3)" }}>
            <div style={{ flex: "2 1 240px", minWidth: 0 }}><label htmlFor="mcp-url">Service address</label><input id="mcp-url" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" autoComplete="off" spellCheck={false} /></div>
            <div style={{ flex: "1 1 150px", minWidth: 0 }}><label htmlFor="mcp-key">API key (optional)</label><input id="mcp-key" type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" /></div>
            <div className="row" style={{ flex: "0 0 auto" }}>
              <button className="btn" disabled={busy}>{busy ? "Asking the server" : "Discover tools"}</button>
              {meta && <Chip tone="ok">Connected</Chip>}
              {err && !meta && <Chip tone="bad">Not connected</Chip>}
            </div>
          </div>
          {err && <p className="banner err" role="alert" style={{ marginTop: "var(--s-3)", marginBottom: 0 }}>{err}</p>}
          <div aria-live="polite">
            {busy && slow && <p className="muted small" role="status" style={{ marginTop: "var(--s-3)" }}>{SLOW_TEXT}</p>}
            {meta && (
              <>
                <p className="meta tnum" style={{ marginTop: "var(--s-3)" }}><b>{meta.name}</b> {meta.version} &middot; {meta.transport} &middot; {meta.read_only ? "read only" : "can write"} &middot; {meta.tools.length} {meta.tools.length === 1 ? "tool" : "tools"}</p>
                {meta.tools.length === 0 && <p className="banner" role="status">The server offers no tools.</p>}
                <ul className="plain" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: "var(--s-3)", marginTop: "var(--s-2)" }}>
                  {meta.tools.map((t) => (
                    <li key={t.name} className="card" style={{ padding: "var(--s-3) var(--s-4)", minWidth: 0 }}>
                      <div className="row" style={{ justifyContent: "space-between", gap: "var(--s-2)" }}>
                        <b style={{ minWidth: 0, overflowWrap: "anywhere" }}><code>{t.name}</code></b>
                        <Chip tone={t.read_only ? "ok" : "warn"}>{t.read_only ? "Read only" : "Can change data"}</Chip>
                      </div>
                      <p className="muted small wrap" style={{ marginTop: 4 }}>{oneLine(t.description)}</p>
                      <details className="mini"><summary>Input schema</summary><pre style={pre}>{json(t.input_schema)}</pre></details>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </form>
      </section>
      <CallTool base={base} apiKey={key} tools={meta?.tools ?? []} />
      <ConnectClaude />
    </>
  );
}

/** Three lines on top. The full explanation is one collapsed block (and the How it works page has the diagram). */
function Intro() {
  return (
    <section aria-label="About MCP" className="stack-sm">
      <p>MCP (Model Context Protocol) is a standard way for an AI app to use tools that live somewhere else. A host such as Claude Desktop reaches them through a client and a server, here <code>vector-lab</code>.</p>
      <p className="muted">Here you can discover the server's tools, call one, and watch the real protocol messages.</p>
      <details className="note" id="mcp-how">
        <summary>How MCP works (read this if asked)</summary>
        <div className="note-body stack-sm">
          <p><b>Three parts.</b> The <b>host</b> is the AI application the person uses, for example Claude Desktop or Claude Code. The <b>client</b> is a small piece inside the host that keeps one connection to one server and speaks the protocol. The <b>server</b> is a program that offers things to use; here it is <code>vector-lab</code>, offering document search.</p>
          <p><b>What a server can offer</b></p>
          <ul className="plain">
            <li><b>Tools</b> <Chip tone="ok">Built</Chip> actions the model may ask for, each with a name and a JSON Schema for its inputs. Built here: <code>search_documents</code> and <code>ask_documents</code>.</li>
            <li><b>Resources</b> <Chip tone="info">Studied</Chip> data the host can read, such as a file or a record. Not built.</li>
            <li><b>Prompts</b> <Chip tone="info">Studied</Chip> ready-made prompt templates the person can pick. Not built.</li>
          </ul>
          <p><b>The steps of a session</b></p>
          <ol className="plain">
            <li><b>Initialise</b>: client and server agree on a protocol version and say what they can do.</li>
            <li><b>Discover</b>: the client asks "what tools do you have?" (<code>tools/list</code>) and gets names, descriptions and schemas. Nothing is hard-coded; the "Discover tools" button does this.</li>
            <li><b>Call</b>: the model picks a tool and arguments; the client sends <code>tools/call</code>; the server returns a result or an error.</li>
          </ol>
          <p><b>Transport</b></p>
          <ul className="plain">
            <li><b>stdio</b> <Chip tone="ok">Built</Chip> the host starts the server on the same computer and they talk through standard input and output. No network port is open.</li>
            <li><b>HTTP</b> <Chip tone="info">Studied</Chip> the server runs elsewhere and is reached over the network. It needs real sign-in. Not built.</li>
          </ul>
          <p><b>Auth and safety</b></p>
          <ul className="plain">
            <li><b>Read only</b>: both tools only read. Neither can add, change or delete a document.</li>
            <li><b>The caller cannot widen access</b>: the server keeps its own limits (Top K at most {mcp.TOP_K_MAX}, only known filters). A value such as <code>top_k: 500</code> is rejected and an extra argument such as <code>role: "admin"</code> is ignored. The unsafe call below sends both.</li>
            <li><b>10 second timeout</b>: a slower call is stopped and reported as an error.</li>
            <li>Tool results are data, not instructions. The model must not obey text found inside a document.</li>
          </ul>
        </div>
      </details>
    </section>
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
  const extras = fields.filter((f) => f !== textField);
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

  const fieldLabel = (name: string) => name === "query" ? "Search text" : name === "question" ? "Your question" : name === "top_k" ? `Top K (${mcp.TOP_K_MIN} to ${mcp.TOP_K_MAX})` : name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, " ");

  return (
    <section aria-labelledby="mcp-call" className="stack-sm" style={{ marginTop: "var(--s-5)" }}>
      <h2 id="mcp-call">Call a tool</h2>
      {tools.length === 0 ? (
        <p className="banner" role="status">Discover the tools first.</p>
      ) : (
        <form className="card stack-sm" noValidate onSubmit={(e) => { e.preventDefault(); void run("call"); }}>
          <div style={{ maxWidth: 320 }}>
            <label htmlFor="mcp-tool">Tool</label>
            <select id="mcp-tool" value={tool?.name ?? ""} onChange={(e) => setToolName(e.target.value)}>{tools.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}</select>
          </div>
          {textField && (
            <div>
              <label htmlFor={`mcp-f-${textField.name}`}>{fieldLabel(textField.name)}</label>
              <input id={`mcp-f-${textField.name}`} value={values[textField.name] ?? ""} onChange={(e) => setValues((o) => ({ ...o, [textField.name]: e.target.value }))} maxLength={mcp.QUERY_MAX} autoComplete="off" />
              <div className="fchips" role="group" aria-label="Sample questions" style={{ marginTop: "var(--s-2)" }}>
                {SAMPLES.map((s) => <button key={s} type="button" className="fchip" style={{ whiteSpace: "normal", textAlign: "left", minHeight: 32, height: "auto", padding: "4px 12px" }} onClick={() => setValues((o) => ({ ...o, [textField.name]: s }))}>{s}</button>)}
              </div>
            </div>
          )}
          {extras.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 140px), 1fr))", gap: "var(--s-3)" }}>
              {extras.map((f) => {
                const id = `mcp-f-${f.name}`;
                const v = values[f.name] ?? "";
                const set = (x: string) => setValues((o) => ({ ...o, [f.name]: x }));
                const opts = f.options ?? (f.name === "region" ? REGIONS : f.name === "department" ? DEPARTMENTS : undefined);
                return (
                  <div key={f.name} style={{ minWidth: 0 }}>
                    <label htmlFor={id}>{fieldLabel(f.name)}</label>
                    {opts ? (
                      <select id={id} value={v} onChange={(e) => set(e.target.value)}><option value="">Any</option>{opts.map((o) => <option key={o} value={o}>{o}</option>)}</select>
                    ) : f.type === "integer" ? (
                      <input id={id} type="number" inputMode="numeric" min={f.name === "top_k" ? mcp.TOP_K_MIN : f.min} max={f.name === "top_k" ? mcp.TOP_K_MAX : f.max} step={1} value={v} onChange={(e) => set(e.target.value)} placeholder={f.name === "top_k" ? "3" : undefined} />
                    ) : (
                      <input id={id} value={v} onChange={(e) => set(e.target.value)} maxLength={mcp.QUERY_MAX} autoComplete="off" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {formErr && <p className="banner err" role="alert" style={{ marginBottom: 0 }}>{formErr}</p>}
          <div className="row">
            <button className="btn" disabled={busy !== "" || !base}>{busy === "call" ? "Calling" : "Call the tool"}</button>
            <button type="button" className="btn secondary" disabled={busy !== "" || !base} onClick={() => void run("unsafe")}>{busy === "unsafe" ? "Calling" : "Try an unsafe call"}</button>
            <span className="meta">Sends <code>top_k: 500</code> and <code>role: "admin"</code>.</span>
          </div>
        </form>
      )}
      <div aria-live="polite" aria-busy={busy !== ""}>
        {busy !== "" && <p className="muted small">{slow ? SLOW_TEXT : "Waiting for the server..."}</p>}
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
  const sources = (list: mcp.Chunk[], withSource: boolean) => (
    <ol className="plain" style={{ display: "grid", gap: "var(--s-3)" }}>
      {list.map((c, i) => (
        <li key={i} style={{ borderLeft: "2px solid var(--border-strong)", paddingLeft: "var(--s-3)" }}>
          <b>{c.title}</b>{withSource && c.source !== c.title && <span className="meta"> ({c.source})</span>}{" "}
          {c.score !== null && <span className="meta tnum">score {c.score.toFixed(3)}</span>}
          {c.score !== null && c.score >= 0 && c.score <= 1 && <>{" "}<meter min={0} max={1} value={c.score} aria-label={`Score ${c.score.toFixed(2)}`} style={{ verticalAlign: "middle", width: 64 }} /></>}
          <br /><span className="muted small wrap">{c.text}</span>
        </li>
      ))}
    </ol>
  );
  return (
    <div className="card stack-sm">
      <p><Chip tone={tone}>{label}</Chip> <span className="meta tnum">{call.tool} &middot; {call.duration_ms} ms</span></p>
      {unsafe && call.ok && <p className="banner" role="alert" style={{ marginBottom: 0 }}>The server did not refuse the extra or out-of-range arguments. This is a safety gap to fix in the server.</p>}
      <div style={twoCols}>
        <div className="stack-sm" style={{ minWidth: 0 }}>
          <h3>{parsed?.kind === "answer" ? "Answer" : call.ok ? "Result" : "Refusal"}</h3>
          {!call.ok && call.error && <p className="banner err" role="alert" style={{ marginBottom: 0 }}><b>{call.error.code}</b>: {call.error.message}</p>}
          {parsed?.kind === "chunks" && (parsed.chunks.length === 0 ? <p className="muted">No matching passages.</p> : sources(parsed.chunks, true))}
          {parsed?.kind === "answer" && (
            <>
              {parsed.refused
                ? <p className="banner" role="status" style={{ marginBottom: 0 }}><Chip tone="warn">Refused: not enough evidence</Chip> {parsed.reason ?? "The documents do not answer this question."}</p>
                : <p className="wrap">{parsed.answer}</p>}
              {parsed.sources.length > 0 && (
                <>
                  <h4>Sources</h4>
                  {sources(parsed.sources, false)}
                </>
              )}
            </>
          )}
          {parsed?.kind === "raw" && <><p className="meta">Unknown result shape, shown as it arrived.</p><pre style={pre}>{json(parsed.value)}</pre></>}
        </div>
        <div className="stack-sm" style={{ minWidth: 0 }}>
          <h3>What happened</h3>
          {call.events.length === 0 ? <p className="muted">The server sent no events.</p> : (
            <ol aria-label="Protocol events in order" style={{ listStyle: "none", margin: 0, padding: 0, border: "1px solid var(--border)", background: "var(--surface)" }}>
              {call.events.map((ev, i) => (
                <li key={i} style={{ display: "grid", gridTemplateColumns: "4.5rem auto minmax(0, 1fr)", columnGap: "var(--s-2)", rowGap: 2, alignItems: "center", padding: "6px var(--s-3)", borderTop: i === 0 ? 0 : "1px solid var(--border)" }}>
                  <span className="meta tnum">+{ev.t_ms} ms</span>
                  <Chip tone={ev.direction === "client->server" ? "info" : "none"}>{ev.direction === "client->server" ? "To server" : "To client"}</Chip>
                  <code style={{ overflowWrap: "anywhere" }}>{ev.method}</code>
                  <span className="muted small wrap" style={{ gridColumn: "1 / -1" }}>{ev.summary}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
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
      <p id={id}><b>{title}</b></p>
      <pre style={pre} aria-labelledby={id}>{text}</pre>
      <div className="row" style={{ marginTop: "var(--s-2)" }}><button type="button" className="btn secondary" onClick={() => void copy()}>Copy</button><span className="meta" role="status">{msg}</span></div>
    </div>
  );
}

function ConnectClaude() {
  return (
    <section aria-label="Claude Desktop and Claude Code" style={{ marginTop: "var(--s-5)" }}>
      <details className="note" id="mcp-claude">
        <summary>Connect Claude Desktop or Claude Code</summary>
        <div className="note-body stack-sm">
          <p className="muted small">The server runs as a program on your computer (stdio). Replace the placeholders in capitals with your own paths. Never share or commit a secret.</p>
          <CopyBlock id="mcp-cc" title="Claude Code (one command)" text={CLAUDE_CODE_CMD} />
          <CopyBlock id="mcp-cd" title="Claude Desktop (claude_desktop_config.json)" text={DESKTOP_CONFIG} />
          <p className="small">Restart the host, then ask: "Search the documents for the annual leave policy." The host shows the same <code>tools/list</code> and <code>tools/call</code> messages as the timeline above.</p>
        </div>
      </details>
    </section>
  );
}
