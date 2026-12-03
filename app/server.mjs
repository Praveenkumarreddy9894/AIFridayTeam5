// RAG backend: local embeddings + vector store (Pinecone or in-memory) + Claude for answers.
import express from "express";
import cors from "cors";
import Anthropic from "@anthropic-ai/sdk";
import { loadChunks, embed } from "./lib/embeddings.mjs";
import { createVectorStore, usingPinecone } from "./lib/vectorStore.mjs";

const PORT = process.env.PORT || 8000;
const TOP_K = 8; // rate tables repeat a row on every page (one page per date range), so fetch more

// --- 1 & 2. Connect to the vector store ---
console.log("Loading embedding model (first run downloads ~25 MB)...");
await embed(["warm-up"]); // load the model now, not on the first question
const store = await createVectorStore();

if (usingPinecone()) {
  // Pinecone already holds the embeddings (written by `npm.cmd run ingest`). Nothing to index here.
  const n = await store.count();
  console.log(`Vector store: ${store.label} (${n} vectors)`);
  if (n === 0) console.warn("WARNING: Pinecone namespace is empty. Run: npm.cmd run ingest");
} else {
  // No Pinecone: index docs/ into memory now (lost on restart).
  const chunks = await loadChunks("docs");
  const vectors = await embed(chunks.map((c) => c.embedText ?? c.text));
  await store.upsert(chunks.map((c, i) => ({ ...c, values: vectors[i] })));
  console.log(`Vector store: ${store.label} (${chunks.length} chunks from docs/)`);
}

// --- Retrieval: embed the question, ask the vector store for the closest chunks ---
async function retrieve(question, k = TOP_K) {
  const [q] = await embed([question]);
  return store.query(q, k);
}

// --- 3. API ---
// Uses the internal GenAI lab gateway when LLM_BASE_URL / LLM_API_KEY are set in app/.env,
// otherwise falls back to the direct Anthropic API (ANTHROPIC_API_KEY).
const MODEL = process.env.LLM_MODEL || (process.env.LLM_BASE_URL ? "genailab-maas-sonnet-4.6" : "claude-opus-5-5");
if (!process.env.LLM_API_KEY && !process.env.ANTHROPIC_API_KEY) {
  console.warn("WARNING: no LLM key set. /search works, but /ask will fail. Add LLM_API_KEY to app/.env");
}
const claude = process.env.LLM_BASE_URL
  ? new Anthropic({ baseURL: process.env.LLM_BASE_URL, apiKey: process.env.LLM_API_KEY })
  : new Anthropic();
console.log(`LLM: ${MODEL} via ${process.env.LLM_BASE_URL || "api.anthropic.com"}`);
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("static"));

// Retrieval only - useful for testing search without calling the LLM
app.post("/search", async (req, res) => {
  const hits = await retrieve(req.body.question || "");
  res.json(hits.map(({ source, score, text }) => ({ source, score: +score.toFixed(3), text })));
});

app.post("/ask", async (req, res) => {
  const question = (req.body.question || "").trim();
  if (!question) return res.status(400).json({ answer: "Please enter a question.", sources: [] });

  try {
    const hits = await retrieve(question);
    const context = hits.map((h, i) => `[${i + 1}] (${h.source})\n${h.text}`).join("\n\n");

    const resp = await claude.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system:
        "You are an assistant for bank staff handling Fixed-Deposit maturity servicing. " +
        "Answer only from the numbered context. Cite sources like [1]. " +
        "If the context does not contain the answer, say you don't know. " +
        "Copy every date, rate and figure exactly as written in the context; never round, convert or infer a date. " +
        "When showing rates over time, group consecutive effective dates that have the same rate and write each group as " +
        "'<rate>: effective <first date> (unchanged through <last date>)', using only dates printed in the context. " +
        "Reply in plain text (no Markdown headings, bold or tables); short numbered lists are fine.",
      messages: [{ role: "user", content: `Context:\n${context}\n\nQuestion: ${question}` }],
    });

    if (resp.stop_reason === "refusal") {
      return res.json({ answer: "The model declined to answer this request.", sources: [] });
    }
    const answer = resp.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    res.json({
      answer,
      sources: hits.map((h, i) => ({ ref: i + 1, source: h.source, score: +h.score.toFixed(3) })),
    });
  } catch (err) {
    console.error(err);
    const msg =
      err instanceof Anthropic.AuthenticationError || /authentication method/i.test(err.message)
        ? "LLM API key missing or invalid. Check LLM_API_KEY in app/.env and restart."
        : "Server error: " + err.message;
    res.status(500).json({ answer: msg, sources: [] });
  }
});

app.listen(PORT, () => console.log(`RAG server running at http://localhost:${PORT}`));
