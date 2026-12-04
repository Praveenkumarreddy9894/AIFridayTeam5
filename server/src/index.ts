import { config } from "./config";
import { createApp } from "./app";
import { createLoginLimiter } from "./auth/loginLimiter";
import { createSessionSigner } from "./auth/session";
import { openUserStore, type DemoAccount } from "./auth/userStore";
import { createRagService } from "./rag/service";

const log = (message: string) => process.stdout.write(`${message}\n`);

const users = openUserStore(config.DATABASE_PATH);

// Demo accounts are created (or their passwords reset) only when their password is set in server/.env.
const demoAccounts: Array<Omit<DemoAccount, "password"> & { password: string | undefined }> = [
  {
    username: "demo",
    email: "demo@example.com",
    name: "Demo User",
    role: "user",
    password: config.DEMO_USER_PASSWORD,
  },
  {
    username: "admin",
    email: "admin@example.com",
    name: "Demo Admin",
    role: "admin",
    password: config.DEMO_ADMIN_PASSWORD,
  },
];
for (const { password, ...account } of demoAccounts) {
  if (password) {
    users.upsertDemoAccount({ ...account, password });
    log(`Demo account ready: ${account.username} (${account.role})`);
  }
}

const rag = createRagService(config, log);
const app = createApp({
  rag,
  auth: {
    users,
    sessions: createSessionSigner({
      secret: config.JWT_ACCESS_SECRET,
      issuer: config.JWT_ISSUER,
      audience: config.JWT_AUDIENCE,
    }),
    limiter: createLoginLimiter(),
    clientOrigin: config.CLIENT_ORIGIN,
    secureCookies: config.NODE_ENV === "production",
  },
  exposeSearch: config.NODE_ENV !== "production",
  log,
});

const server = app.listen(config.PORT, () => {
  log(`API listening on http://localhost:${config.PORT} (${config.NODE_ENV})`);
  log("Indexing the FD knowledge base (first run downloads a ~25 MB embedding model)...");
  void rag.start();
});

function shutdown() {
  server.close(() => {
    users.close();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
