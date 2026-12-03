// INDEXING SCRIPT: docs/ -> chunks -> embeddings -> Pinecone
// Run once (and again whenever you change files in docs/):   npm.cmd run ingest
import { loadChunks, embed } from "./lib/embeddings.mjs";
import { createVectorStore, usingPinecone } from "./lib/vectorStore.mjs";

if (!usingPinecone()) {
  console.error("PINECONE_API_KEY is not set in .env, so there is nothing to ingest into.");
  console.error("Without Pinecone, the server indexes docs/ in memory at startup instead.");
  process.exit(1);
}

const chunks = await loadChunks("docs");
console.log(`1/4 Loaded ${chunks.length} chunks from docs/`);

// Table rows carry a short embedText (focused on the row label); everything else embeds its text.
const vectors = await embed(chunks.map((c) => c.embedText ?? c.text));
console.log(`2/4 Created ${vectors.length} embeddings (${vectors[0].length} numbers each)`);

const store = await createVectorStore();
await store.clear(); // remove old chunks so deleted/edited documents don't linger
console.log(`3/4 Cleared ${store.label}`);

await store.upsert(chunks.map((c, i) => ({ ...c, values: vectors[i] })));
console.log(`4/4 Uploaded ${chunks.length} vectors to ${store.label}`);
console.log("Done. Start the app with: npm.cmd start");
