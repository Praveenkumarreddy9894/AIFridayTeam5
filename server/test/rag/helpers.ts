import { fileURLToPath } from "node:url";
import { ragEnvSchema, type RagConfig } from "../../src/rag/config";

export const KNOWLEDGE_DIR = fileURLToPath(new URL("../../knowledge", import.meta.url));

/** RAG config with no keys at all and keyword retrieval (no model download in tests). */
export function testRagConfig(overrides: Record<string, string> = {}): RagConfig {
  return ragEnvSchema.parse({ KNOWLEDGE_DIR, RAG_RETRIEVER: "keyword", ...overrides });
}
