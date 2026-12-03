import { z } from "zod";

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined));

/**
 * Env vars for the FD knowledge-base Copilot (RAG). Shared by the API server (config.ts) and the
 * standalone `npm run ingest` script, which must not require the JWT secrets.
 */
export const ragEnvShape = {
  /** Folder of .md / .txt / .pdf files, relative to the server's working directory. */
  KNOWLEDGE_DIR: z.string().min(1).default("./knowledge"),
  RAG_TOP_K: z.coerce.number().int().min(1).max(20).default(8),
  /** auto = vectors if the embedding model loads, else keyword search. */
  RAG_RETRIEVER: z.enum(["auto", "vector", "keyword"]).default("auto"),

  // LLM option A: internal GenAI lab gateway (Anthropic-compatible /v1/messages).
  LLM_BASE_URL: optionalString.pipe(z.url({ protocol: /^https?$/ }).optional()),
  LLM_API_KEY: optionalString,
  LLM_MODEL: z.string().min(1).default("genailab-maas-sonnet-4.6"),
  // LLM option B: Anthropic API directly.
  ANTHROPIC_API_KEY: optionalString,
  ANTHROPIC_MODEL: z.string().min(1).default("claude-sonnet-5-5"),

  // Optional persistent vector DB. Without a key, vectors live in memory (rebuilt at start).
  PINECONE_API_KEY: optionalString,
  PINECONE_INDEX: z.string().min(1).default("fd-rag"),
  PINECONE_NAMESPACE: z.string().min(1).default("fd-docs"),
  PINECONE_CLOUD: z.enum(["aws", "gcp", "azure"]).default("aws"),
  PINECONE_REGION: z.string().min(1).default("us-east-1"),
};

export const ragEnvSchema = z.object(ragEnvShape);
export type RagConfig = z.infer<typeof ragEnvSchema>;

/** Which LLM to call, or null for retrieval-only answers. */
export function llmSettings(c: RagConfig) {
  if (c.LLM_BASE_URL && c.LLM_API_KEY)
    return { baseURL: c.LLM_BASE_URL, apiKey: c.LLM_API_KEY, model: c.LLM_MODEL };
  if (c.ANTHROPIC_API_KEY) return { apiKey: c.ANTHROPIC_API_KEY, model: c.ANTHROPIC_MODEL };
  return null;
}

export function pineconeSettings(c: RagConfig) {
  if (!c.PINECONE_API_KEY) return null;
  return {
    apiKey: c.PINECONE_API_KEY,
    index: c.PINECONE_INDEX,
    namespace: c.PINECONE_NAMESPACE,
    cloud: c.PINECONE_CLOUD,
    region: c.PINECONE_REGION,
  };
}
