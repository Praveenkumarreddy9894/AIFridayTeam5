import { config } from "./config";
import { createApp } from "./app";
import { createRagService } from "./rag/service";

const log = (message: string) => process.stdout.write(`${message}\n`);

const rag = createRagService(config, log);
const app = createApp({ rag, exposeSearch: config.NODE_ENV !== "production", log });

const server = app.listen(config.PORT, () => {
  log(`API listening on http://localhost:${config.PORT} (${config.NODE_ENV})`);
  log("Indexing the FD knowledge base (first run downloads a ~25 MB embedding model)...");
  void rag.start();
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
