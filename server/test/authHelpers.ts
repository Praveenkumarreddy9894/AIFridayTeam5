import { createLoginLimiter, type LoginLimiter } from "../src/auth/loginLimiter";
import { createSessionSigner } from "../src/auth/session";
import { openUserStore, type UserStore } from "../src/auth/userStore";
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
