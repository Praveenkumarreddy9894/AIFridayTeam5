// Vector store: Pinecone when PINECONE_API_KEY is set, otherwise an in-memory array.
// Both expose the same interface (ported from fd-rag-app/lib/vectorStore.mjs).
import { EMBEDDING_DIMENSION } from "./embeddings";
import type { Chunk, Hit } from "./types";

export type VectorItem = Chunk & { values: number[] };

export type VectorStore = {
  readonly label: string;
  clear(): Promise<void>;
  upsert(items: VectorItem[]): Promise<void>;
  query(vector: number[], topK: number): Promise<Hit[]>;
  count(): Promise<number>;
};

export type PineconeSettings = {
  apiKey: string;
  index: string;
  namespace: string;
  cloud: "aws" | "gcp" | "azure";
  region: string;
};

export async function createPineconeStore(s: PineconeSettings): Promise<VectorStore> {
  const { Pinecone } = await import("@pinecone-database/pinecone");
  const pc = new Pinecone({ apiKey: s.apiKey });

  // Create the index the first time. suppressConflicts: no error if it already exists.
  await pc.indexes.create({
    name: s.index,
    dimension: EMBEDDING_DIMENSION,
    metric: "cosine",
    spec: { serverless: { cloud: s.cloud, region: s.region } },
    waitUntilReady: true,
    suppressConflicts: true,
  });

  const index = pc.index({ name: s.index, namespace: s.namespace });

  return {
    label: `Pinecone "${s.index}" / "${s.namespace}"`,

    async clear() {
      try {
        await index.deleteAll();
      } catch (err) {
        // Namespace not created yet: nothing to clear.
        if ((err as { name?: string } | null)?.name !== "PineconeNotFoundError") throw err;
      }
    },

    async upsert(items) {
      for (let i = 0; i < items.length; i += 100) {
        await index.upsert({
          records: items.slice(i, i + 100).map(({ id, values, source, text }) => ({
            id,
            values,
            metadata: { source, text },
          })),
        });
      }
    },

    async query(vector, topK) {
      const res = await index.query({ vector, topK, includeMetadata: true });
      return (res.matches ?? []).map((m) => ({
        source: String(m.metadata?.source ?? m.id),
        text: String(m.metadata?.text ?? ""),
        score: m.score ?? 0,
      }));
    },

    async count() {
      const stats = await index.describeIndexStats();
      return stats.namespaces?.[s.namespace]?.recordCount ?? 0;
    },
  };
}

const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * (b[i] ?? 0), 0);

export function createMemoryStore(): VectorStore {
  let items: VectorItem[] = [];
  return {
    label: "in-memory vectors",
    async clear() {
      items = [];
    },
    async upsert(newItems) {
      items.push(...newItems);
    },
    async query(vector, topK) {
      return items
        .map(({ source, text, values }) => ({ source, text, score: dot(vector, values) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);
    },
    async count() {
      return items.length;
    },
  };
}
