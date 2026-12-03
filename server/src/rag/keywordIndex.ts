// BM25 keyword retriever. Used when the embedding model can't be loaded (offline, blocked
// Hugging Face download), so the Copilot still finds relevant passages with zero setup.
import type { Chunk, Hit, Retriever } from "./types";

const STOP_WORDS = new Set(
  "a an and are as at be by can do does for from has have how i if in is it its me my of on or the this to was what when where which who why will with you your".split(
    " ",
  ),
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+(?:\.[0-9]+)?/g) ?? []).filter((t) => !STOP_WORDS.has(t));
}

export function createKeywordIndex(chunks: Chunk[], k1 = 1.2, b = 0.75): Retriever {
  const docs = chunks.map((c) => {
    const terms = tokenize(`${c.source} ${c.embedText ?? c.text}`);
    const tf = new Map<string, number>();
    for (const t of terms) tf.set(t, (tf.get(t) ?? 0) + 1);
    return { chunk: c, tf, length: terms.length };
  });
  const avgLength = docs.reduce((s, d) => s + d.length, 0) / Math.max(docs.length, 1);
  const df = new Map<string, number>();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = (t: string) => {
    const n = df.get(t) ?? 0;
    return Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
  };

  return {
    label: "keyword (BM25)",
    async search(question, topK) {
      const terms = [...new Set(tokenize(question))];
      if (!terms.length) return [];
      const scored = docs
        .map((d) => {
          let score = 0;
          for (const t of terms) {
            const f = d.tf.get(t);
            if (!f) continue;
            score += (idf(t) * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / avgLength));
          }
          return { d, score };
        })
        .filter((x) => x.score > 0)
        .sort((x, y) => y.score - x.score)
        .slice(0, topK);
      const max = scored[0]?.score ?? 1;
      // Normalise to 0..1 so scores read like the cosine scores of the vector retriever.
      return scored.map(({ d, score }): Hit => ({
        source: d.chunk.source,
        text: d.chunk.text,
        score: score / max,
      }));
    },
  };
}
