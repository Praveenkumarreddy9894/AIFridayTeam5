// Local sentence embeddings (all-MiniLM-L6-v2, 384-d). The model (~25 MB) is downloaded from
// Hugging Face on first use and cached; @huggingface/transformers is imported lazily so the
// server (and tests) start even when the package or the network is unavailable.

export const EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";
export const EMBEDDING_DIMENSION = 384;

type Embedder = (texts: string[]) => Promise<number[][]>;

let embedderPromise: Promise<Embedder> | undefined;

async function loadEmbedder(): Promise<Embedder> {
  const { pipeline } = await import("@huggingface/transformers");
  const extractor = await pipeline("feature-extraction", EMBEDDING_MODEL);
  // normalize: true => unit-length vectors, so cosine similarity == dot product
  return async (texts) =>
    (await extractor(texts, { pooling: "mean", normalize: true })).tolist() as number[][];
}

/** Embed texts in batches (keeps memory flat for large PDFs). */
export async function embed(texts: string[], batchSize = 64): Promise<number[][]> {
  embedderPromise ??= loadEmbedder();
  let embedder: Embedder;
  try {
    embedder = await embedderPromise;
  } catch (err) {
    embedderPromise = undefined; // allow a later retry (e.g. network came back)
    throw err;
  }
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize)
    out.push(...(await embedder(texts.slice(i, i + batchSize))));
  return out;
}
