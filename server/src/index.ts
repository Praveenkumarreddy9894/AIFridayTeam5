import { config } from "./config";
import { createApp } from "./app";
import { createLoginLimiter } from "./auth/loginLimiter";
import { createSessionSigner } from "./auth/session";
import { openUserStore, type DemoAccount } from "./auth/userStore";
import { createGoalService } from "./goals/goalService";
import { openGoalStore } from "./goals/goalStore";
import { openPortfolioStore } from "./portfolio/portfolioStore";
import { createRagService } from "./rag/service";

const log = (message: string) => process.stdout.write(`${message}\n`);

const users = openUserStore(config.DATABASE_PATH);
const portfolio = openPortfolioStore(config.DATABASE_PATH);
const goalStore = openGoalStore(config.DATABASE_PATH);
const goals = createGoalService({ goals: goalStore, portfolio, users });

// Demo accounts are created (or their passwords reset) only when their password is set in server/.env.
const demoAccounts: Array<Omit<DemoAccount, "password"> & { password: string | undefined }> = [
  {
    username: "customer",
    email: "customer@example.com",
    name: "Team-5",
    role: "customer",
    password: config.DEMO_CUSTOMER_PASSWORD,
  },
  {
    username: "banker",
    email: "banker@example.com",
    name: "[Sample Banker]",
    role: "banker",
    password: config.DEMO_BANKER_PASSWORD,
  },
];
for (const { password, ...account } of demoAccounts) {
  if (password) {
    users.upsertDemoAccount({ ...account, password });
    log(`Demo account ready: ${account.username} (${account.role})`);
    const stored = users.findByIdentifier(account.username);
    if (account.role === "customer" && stored && portfolio.seedDemoPortfolioIfEmpty(stored.user.id)) {
      log(`Demo portfolio added for ${account.username}`);
    }
    if (account.role === "customer" && stored && goals.seedDemoIfEmpty(stored.user.id)) {
      log(`Demo goals and adviser meeting added for ${account.username}`);
    }
  }
}

const rag = createRagService(config, log);
const app = createApp({
  rag,
  portfolio,
  goals,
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

// "Refreshed nightly" (component 05): re-project every goal once a day so "as at" dates and
// "what's changed" stay current even for clients who don't sign in.
const DAY_MS = 24 * 60 * 60 * 1000;
const refreshGoals = () => log(`Goal projections refreshed: ${goals.refreshAll()} goals`);
refreshGoals();
const nightly = setInterval(refreshGoals, DAY_MS);
nightly.unref();

function shutdown() {
  server.close(() => {
    users.close();
    portfolio.close();
    goalStore.close();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
