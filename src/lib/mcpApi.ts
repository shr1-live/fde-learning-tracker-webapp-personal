// Week 3, Day 1: MCP fundamentals. The vector service (vector-lab) also acts as a small MCP server:
//   GET  {base}/mcp/info  -> what the server offers (name, version, transport, tools with JSON Schemas)
//   POST {base}/mcp/call  -> runs ONE tool and returns the real protocol events, the request and the result or the refusal
// It is called straight from the browser, with the same service address and optional X-Api-Key as the vector search page.
// The shape of every answer is checked here; nothing from the network is trusted as typed.
import { VectorError } from "./vectorApi";

export { savedUrl, cleanUrl, saveUrl, DEFAULT_URL, VectorError } from "./vectorApi";

export type McpTool = { name: string; description: string; input_schema: Record<string, unknown>; read_only: boolean };
export type McpInfo = { name: string; version: string; transport: string; read_only: boolean; tools: McpTool[] };
export type McpEvent = { t_ms: number; direction: "client->server" | "server->client"; method: string; summary: string };
export type McpCall = {
  ok: boolean; tool: string; events: McpEvent[]; request: unknown;
  result: unknown; error: { code: string; message: string } | null; duration_ms: number;
};

/** What the page shows for a successful result: ranked chunks, a cited answer, or something it does not know (raw JSON). */
export type Chunk = { title: string; source: string; score: number | null; text: string };
export type ParsedResult =
  | { kind: "chunks"; chunks: Chunk[] }
  | { kind: "answer"; answer: string; refused: boolean; reason: string | null; sources: Chunk[] }
  | { kind: "raw"; value: unknown };

export const TOP_K_MIN = 1;
export const TOP_K_MAX = 8;
export const QUERY_MAX = 500;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function bad(what: string): never {
  throw new VectorError(`The MCP service sent an answer this page does not understand (${what}). Is the service up to date?`);
}

function toTool(v: unknown): McpTool {
  if (!isObj(v)) return bad("tool is not an object");
  const name = str(v.name);
  if (!name || !/^[A-Za-z0-9_.-]{1,64}$/.test(name)) return bad("tool name");
  if (!isObj(v.input_schema)) return bad(`schema of ${name}`);
  return { name, description: str(v.description) ?? "", input_schema: v.input_schema, read_only: v.read_only === true };
}

export function parseInfo(raw: unknown): McpInfo {
  if (!isObj(raw)) return bad("not an object");
  const name = str(raw.name); const version = str(raw.version); const transport = str(raw.transport);
  if (name === null || version === null || transport === null) return bad("name, version or transport missing");
  if (!Array.isArray(raw.tools)) return bad("tools is not a list");
  return { name, version, transport, read_only: raw.read_only === true, tools: raw.tools.slice(0, 50).map(toTool) };
}

function toEvent(v: unknown): McpEvent {
  if (!isObj(v)) return bad("event is not an object");
  const t = num(v.t_ms); const method = str(v.method); const summary = str(v.summary);
  const direction = v.direction === "client->server" || v.direction === "server->client" ? v.direction : null;
  if (t === null || method === null || summary === null || direction === null) return bad("event fields");
  return { t_ms: t, direction, method, summary };
}

function toError(v: unknown): McpCall["error"] {
  if (v === undefined || v === null) return null;
  if (typeof v === "string") return { code: "error", message: v };
  if (isObj(v)) {
    const message = str(v.message) ?? str(v.detail);
    if (message !== null) return { code: str(v.code) ?? "error", message };
  }
  return bad("error field");
}

export function parseCall(raw: unknown): McpCall {
  if (!isObj(raw)) return bad("not an object");
  if (typeof raw.ok !== "boolean") return bad("ok is not true or false");
  const tool = str(raw.tool); const dur = num(raw.duration_ms);
  if (tool === null || dur === null) return bad("tool or duration_ms missing");
  if (!Array.isArray(raw.events)) return bad("events is not a list");
  const error = toError(raw.error);
  if (!raw.ok && error === null) return bad("a failed call without an error");
  return { ok: raw.ok, tool, events: raw.events.slice(0, 200).map(toEvent), request: raw.request ?? null, result: raw.result ?? null, error, duration_ms: dur };
}

function toChunk(v: unknown): Chunk | null {
  if (!isObj(v)) return null;
  const text = str(v.text) ?? str(v.content) ?? str(v.snippet);
  if (text === null) return null;
  const meta = isObj(v.metadata) ? v.metadata : {};
  const title = str(v.title) ?? str(v.source) ?? str(v.doc_id) ?? "Untitled";
  const source = str(v.source) ?? str(v.doc_id) ?? str(meta.source) ?? title;
  return { title, source, score: num(v.score) ?? num(v.similarity), text };
}
const toChunks = (v: unknown): Chunk[] | null => (Array.isArray(v) ? v.map(toChunk).filter((c): c is Chunk => c !== null) : null);

/** Reads a tool result without assuming one shape; anything unknown is shown as raw JSON instead of being guessed. */
export function parseResult(result: unknown): ParsedResult {
  if (Array.isArray(result)) { const c = toChunks(result); if (c && c.length === result.length) return { kind: "chunks", chunks: c }; }
  if (isObj(result)) {
    const answer = str(result.answer);
    if (answer !== null || typeof result.refused === "boolean") {
      return { kind: "answer", answer: answer ?? "", refused: result.refused === true, reason: str(result.reason), sources: toChunks(result.sources) ?? toChunks(result.citations) ?? [] };
    }
    for (const k of ["hits", "results", "chunks", "matches"]) { const c = toChunks(result[k]); if (c) return { kind: "chunks", chunks: c }; }
  }
  return { kind: "raw", value: result };
}

async function request(base: string, key: string, method: "GET" | "POST", path: string, body: unknown, signal?: AbortSignal): Promise<{ status: number; json: unknown }> {
  let res: Response;
  try {
    res = await fetch(base + path, { method, signal, headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(key ? { "x-api-key": key } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new VectorError("Cannot reach the vector service. Is it running, and is the address right?");
  }
  let json: unknown = null;
  try { json = await res.json(); } catch { /* no JSON body */ }
  return { status: res.status, json };
}

function detailOf(json: unknown): string {
  if (!isObj(json)) return "";
  if (isObj(json.error) && typeof json.error.message === "string") return json.error.message;
  if (typeof json.error === "string") return json.error;
  if (typeof json.detail === "string") return json.detail;
  if (Array.isArray(json.detail)) return json.detail.map((d) => (isObj(d) && typeof d.msg === "string" ? d.msg : "")).filter(Boolean).join("; ");
  return "";
}

function fail(status: number, json: unknown): never {
  if (status === 401 || status === 403) throw new VectorError("The service wants an API key (X-Api-Key). Enter it above.", status);
  if (status === 404) throw new VectorError("This service has no MCP endpoint. Update vector-lab to the Week 3 version and restart it.", status);
  if (status === 429) throw new VectorError("Too many calls in a short time. Wait a moment and try again.", status);
  throw new VectorError(detailOf(json) || `The service answered ${status}.`, status);
}

export async function info(base: string, key: string, signal?: AbortSignal): Promise<McpInfo> {
  const { status, json } = await request(base, key, "GET", "/mcp/info", undefined, signal);
  if (status < 200 || status > 299) fail(status, json);
  return parseInfo(json);
}

/**
 * Runs one tool. A refusal by the server (a call it will not run) is NOT an exception: it comes back as ok=false with the events
 * and the reason, because that is what the page shows. Only an answer that is not a valid call record is an error.
 */
export async function callTool(base: string, key: string, tool: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<McpCall> {
  const { status, json } = await request(base, key, "POST", "/mcp/call", { tool, arguments: args }, signal);
  if (status >= 200 && status <= 299) return parseCall(json);
  if (isObj(json) && json.ok === false && Array.isArray(json.events)) { try { return parseCall(json); } catch { /* fall through to the plain error */ } }
  return fail(status, json);
}

/** The arguments of a call with values the server must refuse: a role it must not accept and a Top K far over the limit. */
export const UNSAFE_ARGUMENTS = { query: "annual leave", top_k: 500, role: "admin" } as const;

/** The JSON Schema fields the form needs, read defensively (type, description, limits, enum, required). */
export type Field = { name: string; type: "string" | "integer"; description: string; required: boolean; min?: number; max?: number; options?: string[] };
export function fieldsOf(schema: Record<string, unknown>): Field[] {
  const props = isObj(schema.properties) ? schema.properties : {};
  const required = Array.isArray(schema.required) ? schema.required.filter((r): r is string => typeof r === "string") : [];
  const out: Field[] = [];
  for (const [name, p] of Object.entries(props)) {
    if (!isObj(p) || !/^[A-Za-z0-9_]{1,40}$/.test(name)) continue;
    const t = p.type === "integer" || p.type === "number" ? "integer" : "string";
    const options = Array.isArray(p.enum) ? p.enum.filter((o): o is string => typeof o === "string") : undefined;
    const min = num(p.minimum) ?? undefined; const max = num(p.maximum) ?? undefined;
    out.push({ name, type: t, description: str(p.description) ?? "", required: required.includes(name), min, max, ...(options && options.length ? { options } : {}) });
  }
  return out;
}
