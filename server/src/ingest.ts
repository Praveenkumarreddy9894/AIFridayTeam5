// INDEXING SCRIPT: knowledge/ -> chunks -> embeddings -> Pinecone.
// Run once, and again whenever files in knowledge/ change:  npm run ingest
// Only needed with PINECONE_API_KEY; without it the API indexes knowledge/ in memory at start.
import { existsSync } from "node:fs";
import path from "node:path";
import { pineconeSettings, ragEnvSchema } from "./rag/config";
import { loadChunks } from "./rag/documents";
import { embed } from "./rag/embeddings";
import { createPineconeStore } from "./rag/vectorStore";

const log = (message: string) => process.stdout.write(`${message}\n`);

if (existsSync(".env")) process.loadEnvFile(".env");
const config = ragEnvSchema.parse(process.env);
const pinecone = pineconeSettings(config);

if (!pinecone) {
  process.stderr.write(
    "PINECONE_API_KEY is not set in server/.env, so there is nothing to ingest into.\n" +
      "Without Pinecone, the API server indexes knowledge/ in memory at startup instead.\n",
  );
  process.exit(1);
}

const chunks = await loadChunks(path.resolve(config.KNOWLEDGE_DIR), log);
log(`1/4 Loaded ${chunks.length} chunks from ${config.KNOWLEDGE_DIR}`);

const vectors = await embed(chunks.map((c) => c.embedText ?? c.text));
log(`2/4 Created ${vectors.length} embeddings (${vectors[0]?.length ?? 0} numbers each)`);

const store = await createPineconeStore(pinecone);
await store.clear(); // remove old chunks so deleted/edited documents don't linger
log(`3/4 Cleared ${store.label}`);

await store.upsert(chunks.map((c, i) => ({ ...c, values: vectors[i] ?? [] })));
log(`4/4 Uploaded ${chunks.length} vectors to ${store.label}`);
log("Done. Start the app with: npm run dev");
