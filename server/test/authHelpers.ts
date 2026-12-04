import { createLoginLimiter, type LoginLimiter } from "../src/auth/loginLimiter";
import { createSessionSigner } from "../src/auth/session";
import { openUserStore, type UserStore } from "../src/auth/userStore";
import { createGoalService } from "../src/goals/goalService";
import { openGoalStore } from "../src/goals/goalStore";
import { openPortfolioStore } from "../src/portfolio/portfolioStore";
import type { AuthDeps } from "../src/routes/auth";

export const TEST_ORIGIN = "http://localhost:5173";
/** Test-only credential, never used outside the in-memory test database. */
export const TEST_PASSWORD = "correct-horse-battery-staple";

export function testAuthDeps(limiter: LoginLimiter = createLoginLimiter()): AuthDeps & { users: UserStore } {
  const users = openUserStore(":memory:");
  users.upsertDemoAccount({
    username: "demo",
    email: "demo@example.com",
    name: "Demo User",
    role: "customer",
    password: TEST_PASSWORD,
  });
  users.upsertDemoAccount({
    username: "staff",
    email: "staff@example.com",
    name: "Demo Banker",
    role: "banker",
    password: TEST_PASSWORD,
  });
  return {
    users,
    sessions: createSessionSigner({
      secret: "test-only-access-0123456789abcdefghijklmnop",
      issuer: "test-issuer",
      audience: "test-audience",
    }),
    limiter,
    clientOrigin: TEST_ORIGIN,
    secureCookies: false,
  };
}

/** In-memory holdings and goals for createApp, sharing the test clock. */
export function testDataDeps(users: UserStore, clock?: () => Date) {
  const portfolio = openPortfolioStore(":memory:");
  const goalStore = openGoalStore(":memory:");
  return { portfolio, goalStore, goals: createGoalService({ goals: goalStore, portfolio, users, clock }) };
}
