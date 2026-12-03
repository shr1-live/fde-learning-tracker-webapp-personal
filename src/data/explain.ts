// Plain-words explanations of the ideas built in the programme, one section per idea, each with a diagram.
// Honest by rule: "Built" means the code exists in this project and was run; "Studied" means learned about, not built.
// Facts come from docs/evidence in the API repository. No real Claude conversation was tested, and the vector service is not hosted.
import type { ComponentType } from "react";
import {
  AccessRulesDiagram, EmbeddingsDiagram, EvaluationDiagram, LlmCallDiagram, McpDiagram,
  PromptsDiagram, RagDiagram, StructuredOutputDiagram, VectorSearchDiagram,
} from "../components/explain/diagrams";

/** The keys of the Practice lab tabs (LabHub TABS ids). */
export type ExplainTab = "lab" | "recruit" | "tasks" | "rag" | "vector" | "docqa" | "mcp" | "notebooks";

export type ExplainStatus = { label: string; state: "Built" | "Studied" };

export type ExplainSectionData = {
  id: string;
  title: string;
  programmeDay: string;
  /** Three plain sentences. */
  whatItIs: [string, string, string];
  /** Four to six short steps. */
  howItWorks: string[];
  tryIt: { label: string; tab: ExplainTab };
  status: ExplainStatus[];
  Diagram: ComponentType;
};

export const EXPLAIN: ExplainSectionData[] = [
  {
    id: "llm-call",
    title: "A call to a language model",
    programmeDay: "Week 1, Day 1",
    whatItIs: [
      "A language model takes text in and writes text out.",
      "Both sides are counted in tokens, which are small pieces of words, and tokens are also what hosted models charge for.",
      "A real call can be slow or fail, so the backend sets limits and says clearly what went wrong.",
    ],
    howItWorks: [
      "The backend sends your prompt to the model with the key kept only in server settings.",
      "A timeout stops a call that takes too long.",
      "A failed call is retried, then the person sees a clear message.",
      "Every call is logged with its time and its tokens in and out.",
      "Each person has a daily limit, so one person cannot use up the budget.",
    ],
    tryIt: { label: "Open Prompts and models and run a practical", tab: "lab" },
    status: [
      { label: "Model call with timeout, retries, limits and token log", state: "Built" },
      { label: "Two local models compared on 20 fixed prompts", state: "Built" },
      { label: "Hosted model comparison and a real Claude conversation", state: "Studied" },
    ],
    Diagram: LlmCallDiagram,
  },
  {
    id: "prompts",
    title: "Prompts and prompt versions",
    programmeDay: "Week 1, Day 2",
    whatItIs: [
      "A prompt is everything the model reads before it answers: the rules, any examples, and your question.",
      "Small changes in the wording change the result, so a prompt is something to test, not guess.",
      "Here seven versions of the instructions were run on the same candidates and scored the same way.",
    ],
    howItWorks: [
      "The system part says the rules, for example that profile text is data and never an order.",
      "Examples show the shape of a good answer.",
      "The question carries the task.",
      "Every version answers the same eight cases, twice.",
      "Our own code checks that every quote in the answer really exists.",
    ],
    tryIt: { label: "Open Recruitment matching", tab: "recruit" },
    status: [
      { label: "Seven prompt versions stored and compared", state: "Built" },
      { label: "Best on the small local model: the 'text is data' rule, 94%", state: "Built" },
      { label: "A hosted model may rank the versions differently", state: "Studied" },
    ],
    Diagram: PromptsDiagram,
  },
  {
    id: "structured-output",
    title: "Structured output and tool calls",
    programmeDay: "Week 1, Day 3",
    whatItIs: [
      "Instead of free text, the model can reply with JSON that names an action and its arguments.",
      "The model only asks; our own code decides whether to run the action.",
      "Example: you write 'remind me to check the laptop lock time on Friday' and a task is created, but only after the arguments pass the checks.",
    ],
    howItWorks: [
      "The model replies with JSON: an action and its arguments.",
      "A schema check tests type, length, allowed values and real dates.",
      "A valid request is run by our code, using only the signed-in person's own data.",
      "An invalid request is refused and the reason goes back to the model, for at most four steps.",
      "A delete creates a question first and waits for your yes.",
      "Every call is written to a log.",
    ],
    tryIt: { label: "Open Structured output and tools", tab: "tasks" },
    status: [
      { label: "Schema validation, tools in code, confirm before delete", state: "Built" },
      { label: "Full flow passed 5 of 5 runs on a small local model", state: "Built" },
      { label: "A stronger hosted model, for example Claude, not tried", state: "Studied" },
    ],
    Diagram: StructuredOutputDiagram,
  },
  {
    id: "evaluation",
    title: "Evaluating answers",
    programmeDay: "Week 2, Day 4",
    whatItIs: [
      "Evaluation means asking the same fixed questions every time and scoring the answers, so a change can be called better or worse with numbers.",
      "The set has 20 questions, 4 of them about things the documents do not say, such as the dress code.",
      "Retrieval and answer are scored separately, so a failure can be traced to the step that caused it.",
    ],
    howItWorks: [
      "Each question has an expected answer and its source document.",
      "The pipeline runs once per setting, changing one thing at a time.",
      "Scores are kept by category: plain, paraphrased, filtered, multi-document and not in the documents.",
      "Compare before and after: the user's metadata filter raised correct answers from 68.8% to 87.5%.",
      "A regression check fails if a key score falls by more than 2 points.",
    ],
    tryIt: { label: "Compare settings in the RAG pipeline tab", tab: "rag" },
    status: [
      { label: "20 question set, scoring, regression check", state: "Built" },
      { label: "Language-model judge written and tested with a fake model, not run", state: "Studied" },
      { label: "Reranking measured once: slower and no better answers", state: "Studied" },
    ],
    Diagram: EvaluationDiagram,
  },
  {
    id: "embeddings",
    title: "Chunks and embeddings",
    programmeDay: "Week 2, Day 2",
    whatItIs: [
      "A long document is cut into chunks, because a short piece answers a question better than a whole file.",
      "An embedding turns each chunk into a list of numbers, 384 of them here, so that texts with similar meaning get similar numbers.",
      "The numbers are stored with the chunk's metadata, such as department, region and year, so they can be filtered later.",
    ],
    howItWorks: [
      "Paragraph chunking makes one chunk per paragraph.",
      "Fixed chunking cuts windows of a set size with an overlap, at word edges.",
      "The embedding model BAAI/bge-small-en-v1.5 makes 384 numbers for each chunk.",
      "Postgres with pgvector stores the numbers, the text and the metadata together.",
      "Every row also records which embedding model made it, so vectors from different models are never compared.",
    ],
    tryIt: { label: "Open Vector search and load the sample documents", tab: "vector" },
    status: [
      { label: "Paragraph and fixed chunking with size and overlap", state: "Built" },
      { label: "Embeddings stored in Postgres with pgvector", state: "Built" },
      { label: "OCR for scanned pages", state: "Studied" },
    ],
    Diagram: EmbeddingsDiagram,
  },
  {
    id: "vector-search",
    title: "Vector, keyword and hybrid search",
    programmeDay: "Week 2, Day 3",
    whatItIs: [
      "Vector search finds the chunks whose numbers are closest to the question's numbers, so it can match meaning when no words are shared.",
      "Keyword search matches the words, which is better for exact terms such as a policy name.",
      "Hybrid search merges both rankings, and Top K decides how many chunks come back.",
    ],
    howItWorks: [
      "The question becomes 384 numbers with the same model as the chunks.",
      "The metadata filter runs inside the database, so a question about Germany never returns the UK policy.",
      "Vector search uses an HNSW index with cosine distance.",
      "Keyword search uses Postgres full text.",
      "Hybrid merges the two rankings.",
      "Top K keeps only the best K chunks: a larger K finds more but brings more noise.",
    ],
    tryIt: { label: "Compare the three modes in Vector search", tab: "vector" },
    status: [
      { label: "pgvector with an HNSW index, hybrid, Top K and filters", state: "Built" },
      { label: "Reranking and streaming answers", state: "Studied" },
      { label: "Hosted deployment of the vector service", state: "Studied" },
    ],
    Diagram: VectorSearchDiagram,
  },
  {
    id: "rag",
    title: "Answers from your own documents (RAG)",
    programmeDay: "Week 2, Day 1 and Day 5",
    whatItIs: [
      "Retrieval-augmented generation first fetches the right pieces of your documents, then answers only from them.",
      "Every answer carries a citation such as [1], so you can open the source and check it.",
      "When the documents do not say, the assistant refuses with a reason instead of guessing.",
    ],
    howItWorks: [
      "Upload: the file is read, cleaned and screened for hidden orders to a model.",
      "The text is cut into chunks, embedded and stored.",
      "Ask: the question retrieves the best chunks, for example for 'After how many minutes does a company laptop lock itself?'",
      "An evidence check tests whether the best match is close enough.",
      "If yes, the answer is a sentence from a source with its citation; if no, a refusal.",
      "A short follow-up such as 'and in Germany?' is completed from the last question, and the completed question is shown.",
    ],
    tryIt: { label: "Open RAG: ask your documents", tab: "docqa" },
    status: [
      { label: "Upload, screening, chunking, cited answers, refusal, follow-ups", state: "Built" },
      { label: "Flagged files never used as context", state: "Built" },
      { label: "OCR for scanned PDFs and streaming answers", state: "Studied" },
      { label: "Hosted deployment of the vector service", state: "Studied" },
    ],
    Diagram: RagDiagram,
  },
  {
    id: "access-rules",
    title: "Who may read which document",
    programmeDay: "Week 2, Day 5",
    whatItIs: [
      "A document assistant must never show a person text they are not allowed to read.",
      "So the server, not the page, adds the rule: your own documents and your department's.",
      "Because the rule runs inside the query, a document you may not read cannot even be ranked, and it looks as if it does not exist.",
    ],
    howItWorks: [
      "The caller is known from the sign-in, not from anything typed in the page.",
      "The server adds the owner and department condition to the database query.",
      "Only readable chunks are ranked and used for the answer.",
      "Asking for someone else's document id gives 404, the same answer as a missing one.",
      "A caller's own filter can only narrow the result, never widen it.",
    ],
    tryIt: { label: "Open RAG: ask your documents", tab: "docqa" },
    status: [
      { label: "Owner and department rules inside the query, tested", state: "Built" },
      { label: "Upload to a department you are not in is refused", state: "Built" },
      { label: "Per-person keys used day to day", state: "Studied" },
    ],
    Diagram: AccessRulesDiagram,
  },
  {
    id: "mcp",
    title: "MCP: tools a model can use",
    programmeDay: "Week 3, Day 1",
    whatItIs: [
      "MCP, the Model Context Protocol, is a standard way for an AI application to use tools that live somewhere else.",
      "Here a small server called vector-lab offers two read-only tools, search_documents and ask_documents, over stdio.",
      "The full explanation and a live protocol view are on the MCP tab.",
    ],
    howItWorks: [
      "The host application starts the server as a program on the same computer.",
      "The client asks 'what tools do you have?' with tools/list.",
      "The model picks a tool and arguments, and the client sends tools/call.",
      "The server checks the arguments, reads the database and returns a result or an error.",
      "Neither tool can add, change or delete a document.",
    ],
    tryIt: { label: "Discover and call the tools", tab: "mcp" },
    status: [
      { label: "MCP server with two read-only tools over stdio", state: "Built" },
      { label: "Connecting a real Claude app: set-up written, no real conversation tested", state: "Studied" },
      { label: "HTTP transport, resources and prompts", state: "Studied" },
    ],
    Diagram: McpDiagram,
  },
];
