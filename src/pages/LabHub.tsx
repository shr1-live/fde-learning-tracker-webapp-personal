import { lazy, Suspense, useEffect, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { Tabs, TabPanel, useTab } from "../components/Tabs";
import { GeminiKeyPanel } from "../components/GeminiKeyPanel";
import { PageSkeleton } from "../components/States";
import { API_URL, getUsage, type Usage } from "../lib/assistantApi";
import { useOwnKey } from "../lib/llmKey";
import { Link, useLocation } from "react-router-dom";
import { ExplainIndex } from "../components/explain/ExplainIndex";
import { ALL_NOTEBOOKS, colabUrl } from "../data/builtWork";

const Lab = lazy(() => import("./Lab"));
const Assistant = lazy(() => import("./Assistant"));
const TaskAssistant = lazy(() => import("./TaskAssistant"));
const Rag = lazy(() => import("./Rag"));
const VectorLab = lazy(() => import("./VectorLab"));
const DocQA = lazy(() => import("./DocQA"));
const Notebooks = lazy(() => import("./Notebooks"));
const McpLab = lazy(() => import("./McpLab"));

const TABS = [{ id: "lab", label: "Prompts and models (Week 1)" }, { id: "recruit", label: "Recruitment matching (Week 1)" }, { id: "tasks", label: "Structured output and tools (Week 1 Day 3)" }, { id: "rag", label: "RAG pipeline (Week 2)" }, { id: "vector", label: "Vector search (Week 2 Day 3)" }, { id: "docqa", label: "RAG: ask your documents (Week 2 Day 5)" }, { id: "mcp", label: "MCP tools (Week 3 Day 1)" }, { id: "explain", label: "How it works" }, { id: "notebooks", label: "Colab notebooks" }];
const SUB: Record<string, string> = {
  lab: "Prompts and models, Week 1 Days 1 to 4: run the practicals, compare models and prompt versions on the same fixed tests, and keep the runs as proof.",
  recruit: "Recruitment matching, Week 1 Days 2 and 5: match candidate profiles to a job description, with quotes from the profile as evidence.",
  tasks: "Structured output and tools, Week 1 Day 3: plain words become a checked task; the server validates every request and deleting needs a confirmation.",
  rag: "RAG pipeline, Week 2 Days 1, 2 and 4: answer questions from approved documents with citations, and measure how chunking and search settings change the results.",
  vector: "Vector search, Week 2 Day 3: live search on Postgres with pgvector. Compare vector, keyword and hybrid search, Top K and metadata filters.",
  docqa: "RAG: ask your documents, Week 2 Day 5: upload documents, ask questions, get cited answers or a refusal. The server decides who may read which document.",
  mcp: "MCP tools, Week 3 Day 1: discover the tools of the vector-lab MCP server, call one, and watch the real protocol messages.",
  explain: "How it works: one plain-words page per idea in the Practice lab, with a diagram, where to try it, and what is built here against what is only studied.",
  notebooks: "Colab notebooks, every day: practise each day's ideas step by step, then compare with the live tools.",
};

// These tabs do not call the Gemini model, so the key panel is hidden there.
const NO_GEMINI_TABS = ["vector", "docqa", "mcp", "explain", "notebooks"];

// Which notebooks belong to which tab (file names without .ipynb). Shown as a short "Practise this" strip under the tab bar.
const TAB_NOTEBOOKS: Record<string, string[]> = {
  lab: ["week1-day1-llm-fundamentals", "week1-day4-evaluation-guardrails"],
  recruit: ["week1-day2-prompt-engineering", "week1-day5-end-to-end-assistant"],
  tasks: ["week1-day3-structured-outputs-tools"],
  rag: ["week2-day1-rag-architecture", "week2-day2-chunking-embeddings"],
  vector: ["week2-day3-vector-search", "week2-day4-rag-evaluation"],
  docqa: ["week2-day5-document-assistant"],
  mcp: ["week3-day1-mcp-server"],
};

// Which explanation sections (ids in src/data/explain.ts) belong to which tab: shown as an "Explain this" strip.
const TAB_EXPLAIN: Record<string, [string, string][]> = {
  lab: [["llm-call", "A call to a language model"], ["evaluation", "Evaluating answers"]],
  recruit: [["prompts", "Prompts and prompt versions"]],
  tasks: [["structured-output", "Structured output and tool calls"]],
  rag: [["embeddings", "Chunks and embeddings"], ["rag", "Answers from your own documents (RAG)"], ["evaluation", "Evaluating answers"]],
  vector: [["embeddings", "Chunks and embeddings"], ["vector-search", "Vector, keyword and hybrid search"]],
  docqa: [["rag", "Answers from your own documents (RAG)"], ["access-rules", "Who may read which document"]],
  mcp: [["mcp", "MCP: tools a model can use"]],
};

/** A short line under the tab bar: the plain-words explanations for this tab, each a link to its own section. */
function ExplainStrip({ tab }: { tab: string }) {
  const items = TAB_EXPLAIN[tab] ?? [];
  if (items.length === 0) return null;
  return (
    <p className="meta" style={{ margin: "var(--s-2) 0" }}>
      <b>Explain this:</b>{" "}
      {items.map(([id, title], i) => <span key={id}>{i > 0 && " · "}<Link to={`/lab?tab=explain#${id}`}>{title}</Link></span>)}
    </p>
  );
}

/** A short strip under the tab bar: the notebooks that explain what this tab does. */
function PractiseStrip({ tab }: { tab: string }) {
  const items = (TAB_NOTEBOOKS[tab] ?? []).flatMap((f) => ALL_NOTEBOOKS.filter((n) => n.file === f));
  if (items.length === 0) return null;
  return (
    <aside className="callout ok" aria-label="Practise this in Google Colab">
      <b>Practise this step by step:</b>{" "}
      {items.map((n, i) => (
        <span key={n.file}>{i > 0 && " · "}<a href={colabUrl(n.file)} target="_blank" rel="noopener noreferrer">{n.built.week}, {n.built.d.length > 1 ? n.label : n.built.days}: {n.built.title}<span className="sr"> (opens in a new tab)</span></a></span>
      ))}
    </aside>
  );
}

/** Practice lab: the lab and both assistants in one place, with ONE "Use your own Gemini key" panel above them. */
export default function LabHub() {
  const tab = useTab(TABS);
  const own = useOwnKey();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => { if (API_URL) getUsage().then(setUsage).catch(() => setUsage(null)); }, [tick, own?.key]);
  const { hash } = useLocation();
  // Links like /lab?tab=explain#rag open that section: the browser does not scroll to it by itself in this router.
  useEffect(() => {
    if (tab !== "explain" || !hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start" }), 50);
    return () => window.clearTimeout(t);
  }, [tab, hash]);
  return (
    <>
      <PageHeader overline="Tools" title="Practice lab" sub={SUB[tab]} />
      <Tabs tabs={TABS} current={tab} label="Practice lab views" />
      {API_URL && !NO_GEMINI_TABS.includes(tab) && <GeminiKeyPanel serverModel={usage && !usage.using_own_key ? usage.model : null} serverConfigured={usage ? usage.configured || !!usage.using_own_key : undefined} onChange={() => setTick((t) => t + 1)} />}
      <ExplainStrip tab={tab} />
      <PractiseStrip tab={tab} />
      <TabPanel label={TABS.find((t) => t.id === tab)!.label}>
        <Suspense fallback={<PageSkeleton />}>
          {tab === "lab" ? <Lab key={tick} /> : tab === "recruit" ? <Assistant key={tick} /> : tab === "rag" ? <Rag /> : tab === "vector" ? <VectorLab /> : tab === "docqa" ? <DocQA /> : tab === "mcp" ? <McpLab /> : tab === "explain" ? <ExplainIndex /> : tab === "notebooks" ? <Notebooks /> : <TaskAssistant key={tick} />}
        </Suspense>
      </TabPanel>
    </>
  );
}
