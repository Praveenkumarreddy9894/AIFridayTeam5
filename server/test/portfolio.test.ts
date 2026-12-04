import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { portfolioSchema } from "@app/shared";
import { createApp } from "../src/app";
import { openPortfolioStore } from "../src/portfolio/portfolioStore";
import { createRagService } from "../src/rag/service";
import { TEST_ORIGIN, TEST_PASSWORD, testAuthDeps, testDataDeps } from "./authHelpers";
import { testRagConfig } from "./rag/helpers";

const servers: Server[] = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
});

const TODAY = new Date("2026-12-04T00:00:00Z");

async function startApi() {
  const auth = testAuthDeps();
  const portfolio = openPortfolioStore(":memory:");
  const userId = (username: string) => {
    const stored = auth.users.findByIdentifier(username);
    if (!stored) throw new Error(`missing test user ${username}`);
    return stored.user.id;
  };
  portfolio.seedDemoPortfolioIfEmpty(userId("demo"), TODAY);

  const rag = createRagService(testRagConfig(), () => {});
  const { goals } = testDataDeps(auth.users);
  const server = createServer(createApp({ rag, auth, portfolio, goals }));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const signIn = async (portal: "customer" | "banker", identifier: string) => {
    const res = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: TEST_ORIGIN },
      body: JSON.stringify({ portal, identifier, password: TEST_PASSWORD, remember: false }),
    });
    expect(res.status).toBe(200);
    return res.headers.get("set-cookie")?.split(";")[0] ?? "";
  };
  const getPortfolio = (cookie?: string) =>
    fetch(`${base}/api/portfolio`, { headers: cookie ? { Cookie: cookie } : {} });
  return { auth, portfolio, userId, signIn, getPortfolio };
}

describe("GET /api/portfolio", () => {
  it("requires a signed-in user", async () => {
    const { getPortfolio } = await startApi();
    expect((await getPortfolio()).status).toBe(401);
  });

  it("is for customers only", async () => {
    const { signIn, getPortfolio } = await startApi();
    const res = await getPortfolio(await signIn("banker", "staff"));
    expect(res.status).toBe(403);
  });

  it("returns the customer's holdings from the database, masked and not cacheable", async () => {
    const { signIn, getPortfolio } = await startApi();
    const res = await getPortfolio(await signIn("customer", "demo"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");

    const body = portfolioSchema.parse(await res.json());
    expect(body.fixedDeposits.map((fd) => fd.maskedNumber)).toEqual(["FD ••••2231", "FD ••••1024"]);
    expect(body.fixedDeposits[0]).toMatchObject({
      principal: 75_000,
      ratePct: 6.9,
      maturityDate: "2026-12-16",
      instruction: "not_given",
    });
    expect(body.recurringDeposits).toHaveLength(1);
    expect(body.recurringDeposits[0]).toMatchObject({ maskedNumber: "RD ••••7781", instalmentsPaid: 12 });
    expect(body.mutualFunds.reduce((sum, f) => sum + f.currentValue, 0)).toBe(100_000);
    // Only masked numbers ever leave the server.
    expect(JSON.stringify(body)).not.toMatch(/account_last4|user_?id/i);
  });

  it("never returns another customer's holdings", async () => {
    const { auth, portfolio, userId, signIn, getPortfolio } = await startApi();
    auth.users.upsertDemoAccount({
      username: "other",
      email: "other@example.com",
      name: "Other Customer",
      role: "customer",
      password: TEST_PASSWORD,
    });
    portfolio.seedDemoPortfolioIfEmpty(userId("other"), TODAY);

    const mine = portfolioSchema.parse(await (await getPortfolio(await signIn("customer", "demo"))).json());
    const theirs = portfolioSchema.parse(
      await (await getPortfolio(await signIn("customer", "other"))).json(),
    );
    const ids = (p: typeof mine) =>
      [...p.fixedDeposits, ...p.recurringDeposits, ...p.mutualFunds].map((h) => h.id);
    expect(ids(mine).some((id) => ids(theirs).includes(id))).toBe(false);
  });

  it("returns an empty portfolio for a customer with no holdings", async () => {
    const { auth, signIn, getPortfolio } = await startApi();
    auth.users.upsertDemoAccount({
      username: "newbie",
      email: "newbie@example.com",
      name: "New Customer",
      role: "customer",
      password: TEST_PASSWORD,
    });
    const body = await (await getPortfolio(await signIn("customer", "newbie"))).json();
    expect(body).toEqual({ fixedDeposits: [], recurringDeposits: [], mutualFunds: [] });
  });
});

describe("portfolio store", () => {
  it("seeds the demo portfolio only once, keeping edits made in the database", () => {
    const store = openPortfolioStore(":memory:");
    expect(store.seedDemoPortfolioIfEmpty("u1", TODAY)).toBe(true);
    expect(store.seedDemoPortfolioIfEmpty("u1", TODAY)).toBe(false);
    expect(store.forUser("u1").fixedDeposits).toHaveLength(2);
    store.close();
  });
});
