// Vector store: Pinecone when PINECONE_API_KEY is set, otherwise an in-memory array.
// Both expose the same methods, so server.mjs does not care which one is used:
//   upsert([{ id, values, source, text }])  - store vectors with their text
//   query(vector, topK)                     - return [{ source, text, score }]
//   count()                                 - number of stored vectors
import { Pinecone } from "@pinecone-database/pinecone";
import { EMBEDDING_DIMENSION } from "./embeddings.mjs";

export const usingPinecone = () => Boolean(process.env.PINECONE_API_KEY);

export async function createVectorStore() {
  return usingPinecone() ? createPineconeStore() : createMemoryStore();
}

// ---------------- Pinecone (persistent, cloud) ----------------
async function createPineconeStore() {
  const indexName = process.env.PINECONE_INDEX || "fd-rag";
  const namespace = process.env.PINECONE_NAMESPACE || "fd-docs";
  const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

  // Create the index the first time. suppressConflicts: no error if it already exists.
  await pc.indexes.create({
    name: indexName,
    dimension: EMBEDDING_DIMENSION,
    metric: "cosine",
    spec: {
      serverless: {
        cloud: process.env.PINECONE_CLOUD || "aws",
        region: process.env.PINECONE_REGION || "us-east-1", // free Starter plan region
      },
    },
    waitUntilReady: true,
    suppressConflicts: true,
  });

  const index = pc.index({ name: indexName, namespace });

  return {
    label: `Pinecone index "${indexName}" / namespace "${namespace}"`,

    async clear() {
      try {
        await index.deleteAll();
      } catch (err) {
        if (err?.name !== "PineconeNotFoundError") throw err; // namespace not created yet: nothing to clear
      }
    },

    async upsert(items) {
      for (let i = 0; i < items.length; i += 100) {             // Pinecone accepts batches; 100 is safe
        await index.upsert({
          records: items.slice(i, i + 100).map(({ id, values, source, text }) => ({
            id,
            values,
            metadata: { source, text },                         // stored next to the vector
          })),
        });
      }
    },

    async query(vector, topK) {
      const res = await index.query({ vector, topK, includeMetadata: true });
      return (res.matches || []).map((m) => ({
        source: m.metadata?.source,
        text: m.metadata?.text,
        score: m.score ?? 0,
      }));
    },

    async count() {
      const stats = await index.describeIndexStats();
      return stats.namespaces?.[namespace]?.recordCount ?? 0;
    },
  };
}

// ---------------- In-memory (no setup, lost on restart) ----------------
function createMemoryStore() {
  let items = [];
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0); // cosine (vectors are normalized)

  return {
    label: "in-memory array (set PINECONE_API_KEY in .env to use Pinecone)",
    async clear() { items = []; },
    async upsert(newItems) { items.push(...newItems); },
    async query(vector, topK) {
      return items
        .map(({ source, text, values }) => ({ source, text, score: dot(vector, values) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);
    },
    async count() { return items.length; },
  };
}
