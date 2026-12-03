import { config } from "./config";
import { createApp } from "./app";

const server = createApp().listen(config.PORT, () => {
  process.stdout.write(`API listening on http://localhost:${config.PORT} (${config.NODE_ENV})\n`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
