// Week 3, Day 2: agent fundamentals. The vector service (vector-lab) runs a small single agent (observe, decide, act):
//   GET  {base}/agent/info  -> the allowed tools, the limits and the stop reasons
//   POST {base}/agent/run   -> runs the loop for ONE question and returns every step plus the stop reason
// Called straight from the browser with the same service address and optional X-Api-Key as the other vector pages.
// The shape of every answer is checked here; nothing from the network is trusted as typed.
import { VectorError } from "./vectorApi";

export { savedUrl, cleanUrl, saveUrl, DEFAULT_URL, VectorError } from "./vectorApi";

export const STOP_REASONS = ["answered", "refused", "step_limit", "time_limit", "tool_error"] as const;
export type StopReason = (typeof STOP_REASONS)[number];
export const QUESTION_MIN = 2;
export const QUESTION_MAX = 500;
export const STEPS_MAX = 6;

export type AgentInfo = { name: string; decider: string; tools: string[]; readOnly: boolean; maxSteps: number; timeLimitS: number; stopReasons: string[] };
export type Step = {
  step: number; decision: string; tool: string | null; arguments: Record<string, unknown>; reason: string;
  status: string; observation: string; flags: string[]; ms: number; result: unknown;
};
export type AgentRun = { stopReason: StopReason; answer: string; steps: Step[]; decider: string; maxSteps: number; timeLimitS: number; durationMs: number };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((t): t is string => typeof t === "string").slice(0, 20) : []);

function bad(what: string): never {
  throw new VectorError(`The agent service sent an answer this page does not understand (${what}). Is the service up to date?`);
}

export function parseInfo(raw: unknown): AgentInfo {
  if (!isObj(raw)) return bad("not an object");
  const limits = isObj(raw.limits) ? raw.limits : null;
  const name = str(raw.name); const decider = str(raw.decider);
  const maxSteps = limits ? num(limits.max_steps) : null; const timeLimitS = limits ? num(limits.time_limit_s) : null;
  if (name === null || decider === null || maxSteps === null || timeLimitS === null || !Array.isArray(raw.tools)) return bad("fields missing");
  return { name, decider, readOnly: raw.read_only === true, maxSteps, timeLimitS, tools: strings(raw.tools), stopReasons: strings(raw.stop_reasons) };
}

function toStep(v: unknown): Step {
  if (!isObj(v)) return bad("step is not an object");
  const step = num(v.step); const decision = str(v.decision); const status = str(v.status); const observation = str(v.observation); const ms = num(v.ms);
  if (step === null || decision === null || status === null || observation === null || ms === null) return bad("step fields");
  return { step, decision, status, observation, ms, tool: str(v.tool), arguments: isObj(v.arguments) ? v.arguments : {}, reason: str(v.reason) ?? "", flags: strings(v.flags), result: v.result ?? null };
}

export function parseRun(raw: unknown): AgentRun {
  if (!isObj(raw)) return bad("not an object");
  const stop = STOP_REASONS.find((s) => s === raw.stop_reason);
  const limits = isObj(raw.limits) ? raw.limits : null;
  const durationMs = num(raw.duration_ms); const decider = str(raw.decider);
  const maxSteps = limits ? num(limits.max_steps) : null; const timeLimitS = limits ? num(limits.time_limit_s) : null;
  if (!stop) return bad("unknown stop reason");
  if (durationMs === null || decider === null || maxSteps === null || timeLimitS === null || !Array.isArray(raw.steps)) return bad("fields missing");
  return { stopReason: stop, answer: str(raw.answer) ?? "", steps: raw.steps.slice(0, 30).map(toStep), decider, maxSteps, timeLimitS, durationMs };
}

function detailOf(json: unknown): string {
  if (!isObj(json)) return "";
  if (isObj(json.error) && typeof json.error.message === "string") return json.error.message;
  if (typeof json.detail === "string") return json.detail;
  return "";
}

function fail(status: number, json: unknown): never {
  if (status === 401) throw new VectorError("The service wants an API key (X-Api-Key). Enter it above.", status);
  if (status === 403) throw new VectorError(detailOf(json) || "The service refused this request.", status);
  if (status === 404) throw new VectorError("This service has no agent endpoint. Update vector-lab to the Week 3 Day 2 version and restart it.", status);
  if (status === 429) throw new VectorError(detailOf(json) || "Too many runs in a short time. Wait a moment and try again.", status);
  throw new VectorError(detailOf(json) || `The service answered ${status}.`, status);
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

export async function info(base: string, key: string, signal?: AbortSignal): Promise<AgentInfo> {
  const { status, json } = await request(base, key, "GET", "/agent/info", undefined, signal);
  if (status < 200 || status > 299) fail(status, json);
  return parseInfo(json);
}

/** Runs the agent for one question. `maxSteps` can only LOWER the service limit. */
export async function runAgent(base: string, key: string, question: string, maxSteps: number | null, signal?: AbortSignal): Promise<AgentRun> {
  const { status, json } = await request(base, key, "POST", "/agent/run", { question, ...(maxSteps !== null ? { max_steps: maxSteps } : {}) }, signal);
  if (status < 200 || status > 299) fail(status, json);
  return parseRun(json);
}

/** What each stop reason means, in plain words (the page shows this next to the named reason). */
export const STOP_TEXT: Record<StopReason, string> = {
  answered: "The agent finished with an answer the documents support.",
  refused: "The documents do not say, or the agent asked for something it may not do, so it stopped without answering.",
  step_limit: "The agent used every step it was allowed without finishing. The limit works.",
  time_limit: "The time limit ran out. The agent was stopped.",
  tool_error: "A tool failed or was given invalid arguments, so the agent stopped.",
};
