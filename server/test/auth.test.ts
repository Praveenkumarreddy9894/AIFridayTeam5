import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { authUserSchema } from "@app/shared";
import { createApp } from "../src/app";
import { MAX_FAILED_LOGINS } from "../src/auth/loginLimiter";
import { createRagService } from "../src/rag/service";
import { TEST_ORIGIN, TEST_PASSWORD, testAuthDeps, testDataDeps } from "./authHelpers";
import { testRagConfig } from "./rag/helpers";

const servers: Server[] = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
});

async function startApi() {
  const rag = createRagService(testRagConfig({}), () => {});
  const auth = testAuthDeps();
  const server = createServer(createApp({ rag, auth, ...testDataDeps(auth.users) }));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const login = (body: unknown, origin: string = TEST_ORIGIN) =>
    fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(body),
    });
  const me = (cookie?: string) => fetch(`${base}/api/auth/me`, { headers: cookie ? { Cookie: cookie } : {} });
  return { login, me };
}

const sessionCookie = (res: Response) => res.headers.get("set-cookie")?.split(";")[0];

describe("POST /api/auth/login", () => {
  it("signs in by username or email and sets an HttpOnly, SameSite=Strict session cookie", async () => {
    const api = await startApi();
    for (const identifier of ["demo", "DEMO@example.com"]) {
      const res = await api.login({
        portal: "customer",
        identifier,
        password: TEST_PASSWORD,
        remember: false,
      });
      expect(res.status).toBe(200);
      expect(authUserSchema.parse(await res.json())).toMatchObject({ name: "Demo User", role: "customer" });
      const setCookie = res.headers.get("set-cookie") ?? "";
      expect(setCookie).toMatch(/^session=/);
      expect(setCookie).toMatch(/HttpOnly/i);
      expect(setCookie).toMatch(/SameSite=Strict/i);
      expect(setCookie).not.toMatch(/Max-Age/i);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("makes the cookie persistent only when remember is ticked", async () => {
    const api = await startApi();
    const res = await api.login({
      portal: "customer",
      identifier: "demo",
      password: TEST_PASSWORD,
      remember: true,
    });
    expect(res.headers.get("set-cookie")).toMatch(/Max-Age=604800/);
  });

  it("gives the same 401 for a wrong password and an unknown user, with no cookie", async () => {
    const api = await startApi();
    const wrong = await api.login({
      portal: "customer",
      identifier: "demo",
      password: "not-the-password",
      remember: false,
    });
    const unknown = await api.login({
      portal: "customer",
      identifier: "nobody",
      password: TEST_PASSWORD,
      remember: false,
    });
    for (const res of [wrong, unknown]) {
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Incorrect username or password." });
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("signs a banker in on the Banker tab only, failing the wrong tab like a wrong password", async () => {
    const api = await startApi();
    const ok = await api.login({
      portal: "banker",
      identifier: "staff",
      password: TEST_PASSWORD,
      remember: false,
    });
    expect(ok.status).toBe(200);
    expect(authUserSchema.parse(await ok.json()).role).toBe("banker");

    const wrongTab = [
      await api.login({ portal: "customer", identifier: "staff", password: TEST_PASSWORD, remember: false }),
      await api.login({ portal: "banker", identifier: "demo", password: TEST_PASSWORD, remember: false }),
    ];
    for (const res of wrongTab) {
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Incorrect username or password." });
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("rejects invalid bodies and foreign origins", async () => {
    const api = await startApi();
    expect(
      (await api.login({ portal: "customer", identifier: "", password: "", remember: false })).status,
    ).toBe(400);
    expect(
      (await api.login({ portal: "admin", identifier: "demo", password: TEST_PASSWORD, remember: false }))
        .status,
    ).toBe(400);
    const foreign = await api.login(
      { portal: "customer", identifier: "demo", password: TEST_PASSWORD, remember: false },
      "https://evil.example",
    );
    expect(foreign.status).toBe(403);
  });

  it(`pauses sign-in after ${MAX_FAILED_LOGINS} failures, even with the right password`, async () => {
    const api = await startApi();
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
      await api.login({
        portal: "customer",
        identifier: "demo",
        password: "wrong-password",
        remember: false,
      });
    }
    const res = await api.login({
      portal: "customer",
      identifier: "demo",
      password: TEST_PASSWORD,
      remember: false,
    });
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});

describe("GET /api/auth/me", () => {
  it("returns the signed-in user for a valid session and 401 otherwise", async () => {
    const api = await startApi();
    const res = await api.login({
      portal: "customer",
      identifier: "demo",
      password: TEST_PASSWORD,
      remember: false,
    });
    const cookie = sessionCookie(res);

    const ok = await api.me(cookie);
    expect(ok.status).toBe(200);
    expect(authUserSchema.parse(await ok.json()).email).toBe("demo@example.com");

    expect((await api.me()).status).toBe(401);
    expect((await api.me(`${cookie}tampered`)).status).toBe(401);
  });
});
