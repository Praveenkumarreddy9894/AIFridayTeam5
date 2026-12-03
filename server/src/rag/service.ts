// The FD knowledge-base Copilot: retrieval (vectors or keyword) + Claude answers with citations.
import path from "node:path";
import type { CopilotAnswer, CopilotSource } from "@app/shared";
import { llmSettings, pineconeSettings, type RagConfig } from "./config";
import { loadChunks as defaultLoadChunks } from "./documents";
import { embed as defaultEmbed } from "./embeddings";
import { createKeywordIndex } from "./keywordIndex";
import { createAnswerer, type Answerer } from "./llm";
import { createMemoryStore, createPineconeStore, type VectorStore } from "./vectorStore";
import type { Chunk, Hit, Logger, Retriever } from "./types";

export type RagStatus =
  | { state: "indexing" }
  | { state: "ready"; retriever: string; passages: number; llm: string | null }
  | { state: "error"; error: string };

export class RagNotReadyError extends Error {
  constructor(readonly status: RagStatus) {
    super(status.state === "error" ? "Knowledge base failed to load" : "Knowledge base is still indexing");
    this.name = "RagNotReadyError";
  }
}

export type RagDeps = {
  loadChunks: (dir: string, log: Logger) => Promise<Chunk[]>;
  embed: (texts: string[]) => Promise<number[][]>;
  createAnswerer: (s: NonNullable<ReturnType<typeof llmSettings>>) => Answerer;
  createPineconeStore: typeof createPineconeStore;
};

const defaultDeps: RagDeps = {
  loadChunks: defaultLoadChunks,
  embed: defaultEmbed,
  createAnswerer,
  createPineconeStore,
};

const EXCERPT_LENGTH = 280;

function excerpt(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > EXCERPT_LENGTH ? `${flat.slice(0, EXCERPT_LENGTH - 1)}…` : flat;
}

function vectorRetriever(store: VectorStore, embed: RagDeps["embed"]): Retriever {
  return {
    label: store.label,
    async search(question, topK) {
      const [q] = await embed([question]);
      return q ? store.query(q, topK) : [];
    },
  };
}

export type RagService = ReturnType<typeof createRagService>;

export function createRagService(config: RagConfig, log: Logger, deps: Partial<RagDeps> = {}) {
  const d: RagDeps = { ...defaultDeps, ...deps };
  const llm = llmSettings(config);
  const answerer = llm ? d.createAnswerer(llm) : null;

  let status: RagStatus = { state: "indexing" };
  let retriever: Retriever | undefined;

  async function buildRetriever(): Promise<{ retriever: Retriever; passages: number }> {
    const dir = path.resolve(config.KNOWLEDGE_DIR);
    const pinecone = pineconeSettings(config);

    // Pinecone already holds the vectors written by `npm run ingest`; nothing to index locally.
    if (pinecone && config.RAG_RETRIEVER !== "keyword") {
      await d.embed(["warm-up"]); // load the model now, not on the first question
      const store = await d.createPineconeStore(pinecone);
      const passages = await store.count();
      if (passages === 0) log("WARNING: Pinecone namespace is empty. Run: npm run ingest");
      return { retriever: vectorRetriever(store, d.embed), passages };
    }

    const chunks = await d.loadChunks(dir, log);
    if (!chunks.length) log(`WARNING: no documents found in ${dir}`);

    if (config.RAG_RETRIEVER !== "keyword") {
      try {
        const vectors = await d.embed(chunks.map((c) => c.embedText ?? c.text));
        const store = createMemoryStore();
        await store.upsert(chunks.map((c, i) => ({ ...c, values: vectors[i] ?? [] })));
        return { retriever: vectorRetriever(store, d.embed), passages: chunks.length };
      } catch (err) {
        if (config.RAG_RETRIEVER === "vector") throw err;
        log(
          `Embedding model unavailable (${err instanceof Error ? err.message : String(err)}). ` +
            "Falling back to keyword search.",
        );
      }
    }
    return { retriever: createKeywordIndex(chunks), passages: chunks.length };
  }

  return {
    /** Index the knowledge base. Never rejects: failures are reported through status(). */
    async start(): Promise<void> {
      status = { state: "indexing" };
      try {
        const built = await buildRetriever();
        retriever = built.retriever;
        status = {
          state: "ready",
          retriever: retriever.label,
          passages: built.passages,
          llm: answerer?.label ?? null,
        };
        log(
          `Copilot ready: ${built.passages} passages via ${retriever.label}; ` +
            `LLM: ${answerer?.label ?? "none (retrieval-only answers)"}`,
        );
      } catch (err) {
        status = { state: "error", error: err instanceof Error ? err.message : String(err) };
        log(`Copilot failed to start: ${status.error}`);
      }
    },

    status(): RagStatus {
      return status;
    },

    async search(question: string): Promise<Hit[]> {
      if (!retriever) throw new RagNotReadyError(status);
      return retriever.search(question, config.RAG_TOP_K);
    },

    async ask(question: string): Promise<CopilotAnswer> {
      if (!retriever || status.state !== "ready") throw new RagNotReadyError(status);
      const hits = await retriever.search(question, config.RAG_TOP_K);
      const sources: CopilotSource[] = hits.map((h, i) => ({
        ref: i + 1,
        source: h.source,
        score: Number(h.score.toFixed(3)),
        excerpt: excerpt(h.text),
      }));
      const steps = [
        `Searched ${status.passages} knowledge-base passages using ${retriever.label}`,
        hits.length
          ? `Kept the ${hits.length} closest passages (best match: ${hits[0]?.source})`
          : "Found no matching passages",
      ];

      if (!hits.length) {
        return {
          answer: "I couldn't find anything about that in the FD knowledge base, so I can't answer it.",
          steps,
          sources: [],
          mode: answerer ? "llm" : "retrieval-only",
          retriever: retriever.label,
        };
      }

      if (!answerer) {
        steps.push("No LLM is configured, so the most relevant passages are shown verbatim");
        const top = sources.slice(0, 3);
        return {
          answer:
            "No LLM is configured on the server, so here are the most relevant passages from the knowledge base:\n\n" +
            top.map((s) => `[${s.ref}] ${s.excerpt}`).join("\n\n"),
          steps,
          sources: top,
          mode: "retrieval-only",
          retriever: retriever.label,
        };
      }

      steps.push(`Asked ${answerer.label} to answer only from those passages, citing each fact`);
      const answer = await answerer.answer(question, hits);
      // Show only the passages the answer actually cites (keeping their numbers); all of them if none are cited.
      const cited = new Set([...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
      const shown = sources.filter((s) => cited.has(s.ref));
      return {
        answer,
        steps,
        sources: shown.length ? shown : sources,
        mode: "llm",
        retriever: retriever.label,
      };
    },
  };
}
