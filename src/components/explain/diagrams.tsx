import type { ReactNode } from "react";

// One small inline SVG per idea. Only CSS variables are used for colour, so light and dark follow the theme.
// Every diagram is drawn in a 360 unit wide box so the text stays readable at 375 px (no sideways scroll).

type Tone = "plain" | "accent" | "ok" | "bad" | "dashed";

const TONES: Record<Tone, { fill: string; stroke: string; dash?: string }> = {
  plain: { fill: "var(--surface-2)", stroke: "var(--border-strong)" },
  accent: { fill: "var(--accent-soft)", stroke: "var(--accent)" },
  ok: { fill: "var(--success-soft)", stroke: "var(--success)" },
  bad: { fill: "var(--danger-soft)", stroke: "var(--danger)" },
  dashed: { fill: "var(--surface)", stroke: "var(--border-strong)", dash: "5 4" },
};

const mainText = { fill: "var(--text)", fontSize: 13, fontWeight: 600, fontFamily: "inherit" } as const;
const subText = { fill: "var(--text-2)", fontSize: 12, fontFamily: "inherit" } as const;

/** The frame: figure, svg with title and description, one arrow head. */
function Svg({ id, title, desc, h, children }: { id: string; title: string; desc: string; h: number; children: ReactNode }) {
  return (
    <figure style={{ margin: 0, maxWidth: 480, marginInline: "auto", overflowX: "auto" }}>
      <svg viewBox={`0 0 360 ${h}`} role="img" aria-label={title} aria-labelledby={`${id}-t ${id}-d`} style={{ width: "100%", height: "auto", display: "block" }}>
        <title id={`${id}-t`}>{title}</title>
        <desc id={`${id}-d`}>{desc}</desc>
        <defs>
          <marker id={`${id}-ar`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill="var(--accent)" />
          </marker>
        </defs>
        {children}
      </svg>
    </figure>
  );
}

/** A box with one bold line and optional smaller lines under it. */
function Box({ x, y, w, h, lines, tone = "plain" }: { x: number; y: number; w: number; h: number; lines: string[]; tone?: Tone }) {
  const t = TONES[tone];
  const step = 16;
  const first = y + h / 2 - ((lines.length - 1) * step) / 2 + 4.5;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={t.fill} stroke={t.stroke} strokeWidth={1.25} strokeDasharray={t.dash} />
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={first + i * step} textAnchor="middle" style={i === 0 ? mainText : subText}>{l}</text>
      ))}
    </g>
  );
}

function Arrow({ id, x1, y1, x2, y2, label, lx, ly, anchor = "start" }: { id: string; x1: number; y1: number; x2: number; y2: number; label?: string; lx?: number; ly?: number; anchor?: "start" | "end" | "middle" }) {
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeWidth={1.5} markerEnd={`url(#${id}-ar)`} />
      {label && <text x={lx ?? x2 + 8} y={ly ?? (y1 + y2) / 2 + 4} textAnchor={anchor} style={subText}>{label}</text>}
    </g>
  );
}

/** Prompt in, model, text out; tokens counted on both sides; limits and retry. */
export function LlmCallDiagram() {
  const id = "dg-llm";
  return (
    <Svg id={id} h={288} title="One call to a language model" desc="A prompt goes into the model, counted as input tokens. The model returns text, counted as output tokens. A timeout, a daily limit and a retry guard the call.">
      <Box x={30} y={10} w={300} h={40} lines={["Prompt", "your text and instructions"]} />
      <Arrow id={id} x1={180} y1={50} x2={180} y2={72} label="tokens in" lx={192} />
      <Box x={30} y={72} w={300} h={40} lines={["Model", "writes the reply piece by piece"]} tone="accent" />
      <Arrow id={id} x1={180} y1={112} x2={180} y2={134} label="tokens out" lx={192} />
      <Box x={30} y={134} w={300} h={40} lines={["Text", "checked by our own code"]} />
      <Box x={30} y={200} w={300} h={72} lines={["Limits and retry", "a timeout and a daily limit per person", "a failed call is retried, then reported"]} tone="dashed" />
    </Svg>
  );
}

/** System rules, examples and the question make one prompt; versions are compared. */
export function PromptsDiagram() {
  const id = "dg-prompts";
  return (
    <Svg id={id} h={330} title="Prompt parts and prompt versions" desc="A system message, examples and the question are combined into one prompt for the model, which gives an answer. Several prompt versions are run on the same cases and their scores compared.">
      <Box x={10} y={10} w={104} h={52} lines={["System", "the rules"]} />
      <Box x={128} y={10} w={104} h={52} lines={["Examples", "few-shot"]} />
      <Box x={246} y={10} w={104} h={52} lines={["Question", "the task"]} />
      <Arrow id={id} x1={62} y1={62} x2={110} y2={96} />
      <Arrow id={id} x1={180} y1={62} x2={180} y2={96} />
      <Arrow id={id} x1={298} y1={62} x2={250} y2={96} />
      <Box x={30} y={96} w={300} h={40} lines={["Model", "one answer for each prompt version"]} tone="accent" />
      <Arrow id={id} x1={180} y1={136} x2={180} y2={158} />
      <Box x={30} y={158} w={300} h={40} lines={["Answer", "every quote must be real"]} />
      <Box x={30} y={222} w={300} h={92} lines={["Versions compared on the same cases", "v1 plain 84%, v2 structured 88%", "v4 'text is data, not orders' 94%", "small local model, 8 candidates"]} tone="ok" />
    </Svg>
  );
}

/** The model proposes JSON, the schema decides, only our code calls the tool. */
export function StructuredOutputDiagram() {
  const id = "dg-struct";
  return (
    <Svg id={id} h={446} title="Structured output and a tool call" desc="A question goes to the model, which replies with JSON. A schema check decides. A valid request makes our code call the tool for the signed-in person and return the result. An invalid request is refused and the reason goes back to the model. A delete first asks the person to confirm.">
      <Box x={30} y={10} w={300} h={40} lines={["Question", "one sentence in plain words"]} />
      <Arrow id={id} x1={180} y1={50} x2={180} y2={72} />
      <Box x={30} y={72} w={300} h={40} lines={["Model replies with JSON", "action and arguments, nothing runs yet"]} tone="accent" />
      <Arrow id={id} x1={180} y1={112} x2={180} y2={134} />
      <Box x={30} y={134} w={300} h={40} lines={["Schema check", "type, length, allowed values, dates"]} />
      <Arrow id={id} x1={140} y1={174} x2={92} y2={212} label="valid" lx={118} ly={196} anchor="end" />
      <Arrow id={id} x1={220} y1={174} x2={268} y2={212} label="invalid" lx={242} ly={196} />
      <Box x={10} y={212} w={165} h={64} lines={["Our code calls", "the tool", "only your own data"]} tone="ok" />
      <Box x={185} y={212} w={165} h={64} lines={["Refused", "the reason goes back", "to the model"]} tone="bad" />
      <Arrow id={id} x1={92} y1={276} x2={92} y2={304} />
      <Box x={10} y={304} w={165} h={44} lines={["Result to the model", "then a short reply"]} />
      <Box x={30} y={376} w={300} h={56} lines={["A delete asks for your yes first", "nothing is deleted before it"]} tone="dashed" />
    </Svg>
  );
}

/** Fixed test set, run, score by category, compare, gate. */
export function EvaluationDiagram() {
  const id = "dg-eval";
  return (
    <Svg id={id} h={356} title="Evaluating a system with a fixed test set" desc="A fixed test set is run through the pipeline, scored by category, and the scores before and after a change are compared. A gate passes when no score fell and fails when one did.">
      <Box x={30} y={10} w={300} h={40} lines={["Test set", "20 fixed questions, expected answers"]} />
      <Arrow id={id} x1={180} y1={50} x2={180} y2={72} />
      <Box x={30} y={72} w={300} h={40} lines={["Run", "same pipeline, one setting changed"]} />
      <Arrow id={id} x1={180} y1={112} x2={180} y2={134} />
      <Box x={30} y={134} w={300} h={40} lines={["Score by category", "plain, paraphrase, filter, not in docs"]} />
      <Arrow id={id} x1={180} y1={174} x2={180} y2={196} />
      <Box x={30} y={196} w={300} h={40} lines={["Compare before and after", "for example correct 68.8% to 87.5%"]} tone="accent" />
      <Arrow id={id} x1={140} y1={236} x2={92} y2={274} />
      <Arrow id={id} x1={220} y1={236} x2={268} y2={274} />
      <Box x={10} y={274} w={165} h={68} lines={["Gate passes", "no score fell", "by over 2 points"]} tone="ok" />
      <Box x={185} y={274} w={165} h={68} lines={["Gate fails", "a score fell:", "fix before release"]} tone="bad" />
    </Svg>
  );
}

/** Text, chunks, vectors, stored with metadata. */
export function EmbeddingsDiagram() {
  const id = "dg-emb";
  return (
    <Svg id={id} h={266} title="From text to stored vectors" desc="A document is cut into chunks. Each chunk becomes a vector of 384 numbers. The vectors are stored in Postgres with pgvector, together with metadata such as department, region, year and owner.">
      <Box x={30} y={10} w={300} h={40} lines={["Document", "title, text and tags"]} />
      <Arrow id={id} x1={180} y1={50} x2={180} y2={72} />
      <Box x={30} y={72} w={300} h={40} lines={["Chunks", "by paragraph, or fixed size with overlap"]} />
      <Arrow id={id} x1={180} y1={112} x2={180} y2={134} label="embedding model" lx={192} />
      <Box x={30} y={134} w={300} h={40} lines={["Vectors", "each chunk becomes 384 numbers"]} tone="accent" />
      <Arrow id={id} x1={180} y1={174} x2={180} y2={196} />
      <Box x={30} y={196} w={300} h={56} lines={["Stored in Postgres with pgvector", "plus department, region, year, owner"]} tone="ok" />
    </Svg>
  );
}

/** Filter inside the database, vector and keyword search, merge, Top K. */
export function VectorSearchDiagram() {
  const id = "dg-vs";
  return (
    <Svg id={id} h={368} title="Hybrid search with a filter and Top K" desc="The question becomes numbers too. A metadata filter is applied inside the database. Vector search finds the closest numbers and keyword search matches words. The two rankings are merged and only the Top K chunks are returned.">
      <Box x={30} y={10} w={300} h={40} lines={["Question", "turned into 384 numbers too"]} />
      <Arrow id={id} x1={180} y1={50} x2={180} y2={72} />
      <Box x={30} y={72} w={300} h={40} lines={["Filter inside the database", "department, region, year"]} tone="dashed" />
      <Arrow id={id} x1={120} y1={112} x2={92} y2={142} />
      <Arrow id={id} x1={240} y1={112} x2={268} y2={142} />
      <Box x={10} y={142} w={165} h={64} lines={["Vector search", "closest numbers", "HNSW index"]} />
      <Box x={185} y={142} w={165} h={64} lines={["Keyword search", "matching words", "Postgres full text"]} />
      <Arrow id={id} x1={92} y1={206} x2={130} y2={236} />
      <Arrow id={id} x1={268} y1={206} x2={230} y2={236} />
      <Box x={30} y={236} w={300} h={40} lines={["Hybrid merge", "both rankings combined"]} tone="accent" />
      <Arrow id={id} x1={180} y1={276} x2={180} y2={298} />
      <Box x={30} y={298} w={300} h={52} lines={["Top K", "only the K best chunks come back"]} tone="ok" />
    </Svg>
  );
}

/** Upload lane and ask lane of the document assistant. */
export function RagDiagram() {
  const id = "dg-rag";
  const ys = [28, 86, 144, 202, 260];
  return (
    <Svg id={id} h={340} title="Retrieval-augmented generation, upload and ask" desc="Upload: a file is screened, cut into chunks, embedded and stored. Ask: a question retrieves chunks, an evidence check follows, and then either a cited answer or a refusal with a reason.">
      <text x={92} y={16} textAnchor="middle" style={mainText}>Upload</text>
      <text x={268} y={16} textAnchor="middle" style={mainText}>Ask</text>
      <Box x={10} y={ys[0]!} w={165} h={40} lines={["Upload", "txt, md, pdf, docx"]} />
      <Box x={10} y={ys[1]!} w={165} h={40} lines={["Screen", "hidden orders flagged"]} tone="bad" />
      <Box x={10} y={ys[2]!} w={165} h={40} lines={["Chunk", "keeps title and part"]} />
      <Box x={10} y={ys[3]!} w={165} h={40} lines={["Embed", "384 numbers each"]} />
      <Box x={10} y={ys[4]!} w={165} h={40} lines={["Store", "Postgres + pgvector"]} tone="ok" />
      {ys.slice(0, 4).map((y, i) => <Arrow key={i} id={id} x1={92} y1={y + 40} x2={92} y2={ys[i + 1]!} />)}
      <Box x={185} y={ys[0]!} w={165} h={40} lines={["Question", "follow-ups too"]} />
      <Box x={185} y={ys[1]!} w={165} h={40} lines={["Retrieve", "hybrid, Top K, filter"]} tone="accent" />
      <Box x={185} y={ys[2]!} w={165} h={40} lines={["Evidence check", "is the best match close?"]} />
      <Arrow id={id} x1={268} y1={ys[0]! + 40} x2={268} y2={ys[1]!} />
      <Arrow id={id} x1={268} y1={ys[1]! + 40} x2={268} y2={ys[2]!} />
      <Arrow id={id} x1={250} y1={ys[2]! + 40} x2={225} y2={ys[3]!} />
      <Arrow id={id} x1={286} y1={ys[2]! + 40} x2={311} y2={ys[3]!} />
      <Box x={185} y={ys[3]!} w={78} h={64} lines={["Cited", "answer", "[1]"]} tone="ok" />
      <Box x={272} y={ys[3]!} w={78} h={64} lines={["Refusal", "and", "reason"]} tone="bad" />
      <text x={180} y={332} textAnchor="middle" style={subText}>Ask reads the chunks that Upload stored.</text>
    </Svg>
  );
}

/** The server adds the access rule inside the query. */
export function AccessRulesDiagram() {
  const id = "dg-acc";
  return (
    <Svg id={id} h={304} title="Access rules inside the query" desc="A signed-in caller asks a question. The server adds the owner and department rule inside the database query. Readable chunks are ranked and cited. A document the caller may not read looks missing, with a not found answer. A caller's own filter can only narrow the result.">
      <Box x={30} y={10} w={300} h={40} lines={["Caller", "signed in: person and department"]} />
      <Arrow id={id} x1={180} y1={50} x2={180} y2={72} />
      <Box x={30} y={72} w={300} h={40} lines={["Rule added by the server", "owner or department, inside the query"]} tone="accent" />
      <Arrow id={id} x1={120} y1={112} x2={92} y2={142} />
      <Arrow id={id} x1={240} y1={112} x2={268} y2={142} />
      <Box x={10} y={142} w={165} h={76} lines={["Allowed", "your documents and", "your department's", "ranked and cited"]} tone="ok" />
      <Box x={185} y={142} w={165} h={76} lines={["Not allowed", "someone else's file", "looks missing", "answer: 404"]} tone="bad" />
      <Box x={30} y={242} w={300} h={48} lines={["A caller's own filter can only narrow", "it never widens access"]} tone="dashed" />
    </Svg>
  );
}

/** Host, client, MCP server over stdio, database. */
export function McpDiagram() {
  const id = "dg-mcp";
  return (
    <Svg id={id} h={310} title="MCP: host, client, server and database" desc="The host application, such as Claude Desktop or Claude Code, contains an MCP client. The client talks to the vector-lab MCP server over stdio with tools/list and tools/call. The server offers read-only tools and reads the documents in Postgres with pgvector.">
      <rect x={10} y={10} width={340} height={104} fill="var(--surface)" stroke="var(--border-strong)" strokeWidth={1.25} />
      <text x={22} y={30} style={subText}>Host: Claude Desktop or Claude Code</text>
      <Box x={40} y={44} w={280} h={56} lines={["MCP client", "one connection per server"]} />
      <Arrow id={id} x1={180} y1={114} x2={180} y2={150} label="stdio: tools/list, tools/call" lx={192} />
      <Box x={30} y={150} w={300} h={64} lines={["vector-lab MCP server", "search_documents, ask_documents", "read-only tools"]} tone="accent" />
      <Arrow id={id} x1={180} y1={214} x2={180} y2={252} label="reads only" lx={192} />
      <Box x={30} y={252} w={300} h={44} lines={["Postgres + pgvector", "the documents"]} tone="ok" />
    </Svg>
  );
}
