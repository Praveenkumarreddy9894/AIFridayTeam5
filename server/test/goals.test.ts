import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import {
  adviserQueueSchema,
  changeRequestSchema,
  goalsOverviewSchema,
  meetingSchema,
  type GoalValues,
} from "@app/shared";
import { createApp } from "../src/app";
import { diffSnapshots } from "../src/goals/goalService";
import { createRagService } from "../src/rag/service";
import { TEST_ORIGIN, TEST_PASSWORD, testAuthDeps, testDataDeps } from "./authHelpers";
import { testRagConfig } from "./rag/helpers";

const servers: Server[] = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
});

async function startApi() {
  let now = new Date("2026-12-04T10:00:00Z");
  const clock = () => now;
  const auth = testAuthDeps();
  const data = testDataDeps(auth.users, clock);
  const userId = (username: string) => {
    const stored = auth.users.findByIdentifier(username);
    if (!stored) throw new Error(`missing test user ${username}`);
    return stored.user.id;
  };
  data.portfolio.seedDemoPortfolioIfEmpty(userId("demo"), now);
  data.goals.seedDemoIfEmpty(userId("demo"));

  const rag = createRagService(testRagConfig(), () => {});
  const server = createServer(createApp({ rag, auth, ...data }));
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
  const call = (cookie: string, path: string, method = "GET", body?: unknown, origin = TEST_ORIGIN) =>
    fetch(`${base}${path}`, {
      method,
      headers: {
        Cookie: cookie,
        ...(method === "GET" ? {} : { Origin: origin }),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const overview = async (cookie: string) =>
    goalsOverviewSchema.parse(await (await call(cookie, "/api/goals")).json());
  const advance = (ms: number) => {
    now = new Date(now.getTime() + ms);
  };
  return { auth, data, userId, signIn, call, overview, advance };
}

describe("GET /api/goals", () => {
  it("requires a signed-in customer", async () => {
    const { signIn, call } = await startApi();
    expect((await call("", "/api/goals")).status).toBe(401);
    expect((await call(await signIn("banker", "staff"), "/api/goals")).status).toBe(403);
  });

  it("shows each goal with a scenario range, status, review prompt and what's changed", async () => {
    const { signIn, overview } = await startApi();
    const body = await overview(await signIn("customer", "demo"));
    expect(body.asAt).toBe("2026-12-04");
    expect(body.goals.map((g) => g.name)).toEqual(["Home down payment", "Child's higher education"]);

    for (const g of body.goals) {
      const { adverse, central, favourable } = g.projection;
      expect(adverse).toBeLessThanOrEqual(central);
      expect(central).toBeLessThanOrEqual(favourable);
    }
    const [home, education] = body.goals;
    expect(home?.projection.status).toBe("on_track");
    expect(home?.needsReview).toBe(true); // reviewed 14 months ago
    expect(education?.projection.status).toBe("behind");
    expect(education?.needsReview).toBe(false);
    expect(education?.whatsChanged?.since).toBe("2026-11-04");
    expect(education?.whatsChanged?.items).toContainEqual(expect.objectContaining({ kind: "value" }));
    expect(body.meeting?.scheduledFor).toBe("2026-12-11");
    expect(body.meeting?.prep.status).toBe("not_started");
  });
});

describe("goal changes need the adviser (component 04)", () => {
  const newGoal = (holdingIds: string[]): GoalValues => ({
    name: "Car",
    targetAmount: 500_000,
    targetDate: "2029-06-01",
    holdingIds,
  });

  it("keeps a new goal pending until the adviser approves it", async () => {
    const { signIn, call, overview } = await startApi();
    const customer = await signIn("customer", "demo");
    const res = await call(customer, "/api/goals/changes", "POST", { kind: "create", goal: newGoal([]) });
    expect(res.status).toBe(201);
    const request = changeRequestSchema.parse(await res.json());
    expect(request.status).toBe("pending");

    let body = await overview(customer);
    expect(body.goals).toHaveLength(2);
    expect(body.pendingNewGoals.map((r) => r.proposed.name)).toEqual(["Car"]);

    const banker = await signIn("banker", "staff");
    const decided = await call(banker, `/api/adviser/changes/${request.id}/decision`, "POST", {
      decision: "approve",
    });
    expect(decided.status).toBe(200);

    body = await overview(customer);
    const car = body.goals.find((g) => g.name === "Car");
    expect(car?.lastReviewedAt).toBe("2026-12-04");
    expect(body.pendingNewGoals).toHaveLength(0);
    expect(body.recentDecisions[0]?.status).toBe("approved");
  });

  it("refreshes a stale goal's review date when the adviser confirms it is still right", async () => {
    const { signIn, call, overview } = await startApi();
    const customer = await signIn("customer", "demo");
    const home = (await overview(customer)).goals.find((g) => g.needsReview);
    if (!home) throw new Error("expected a goal needing review");

    const res = await call(customer, "/api/goals/changes", "POST", { kind: "reconfirm", goalId: home.id });
    const request = changeRequestSchema.parse(await res.json());
    // Only one pending change per goal.
    const again = await call(customer, "/api/goals/changes", "POST", { kind: "reconfirm", goalId: home.id });
    expect(again.status).toBe(409);

    await call(await signIn("banker", "staff"), `/api/adviser/changes/${request.id}/decision`, "POST", {
      decision: "approve",
    });
    const after = (await overview(customer)).goals.find((g) => g.id === home.id);
    expect(after?.needsReview).toBe(false);
  });

  it("returns a rejected change to the client with the adviser's note, leaving the goal unchanged", async () => {
    const { signIn, call, overview } = await startApi();
    const customer = await signIn("customer", "demo");
    const [home] = (await overview(customer)).goals;
    if (!home) throw new Error("expected a goal");
    const res = await call(customer, "/api/goals/changes", "POST", {
      kind: "update",
      goalId: home.id,
      goal: { ...home, targetAmount: 900_000, holdingIds: home.holdingIds },
    });
    const request = changeRequestSchema.parse(await res.json());

    await call(await signIn("banker", "staff"), `/api/adviser/changes/${request.id}/decision`, "POST", {
      decision: "reject",
      note: "Let's talk this through at the meeting.",
    });
    const body = await overview(customer);
    expect(body.goals.find((g) => g.id === home.id)?.targetAmount).toBe(250_000);
    expect(body.recentDecisions[0]).toMatchObject({
      status: "rejected",
      adviserNote: "Let's talk this through at the meeting.",
    });
  });

  it("refuses holdings that are another goal's or not the client's own", async () => {
    const { signIn, call, overview } = await startApi();
    const customer = await signIn("customer", "demo");
    const [home] = (await overview(customer)).goals;
    const taken = home?.holdingIds[0] ?? "";
    const conflict = await call(customer, "/api/goals/changes", "POST", {
      kind: "create",
      goal: newGoal([taken]),
    });
    expect(conflict.status).toBe(409);
    const foreign = await call(customer, "/api/goals/changes", "POST", {
      kind: "create",
      goal: newGoal(["not-my-holding"]),
    });
    expect(foreign.status).toBe(400);
  });

  it("validates the goal and the request origin", async () => {
    const { signIn, call } = await startApi();
    const customer = await signIn("customer", "demo");
    const pastDate = await call(customer, "/api/goals/changes", "POST", {
      kind: "create",
      goal: { ...newGoal([]), targetDate: "2026-12-10" },
    });
    expect(pastDate.status).toBe(400);
    const tiny = await call(customer, "/api/goals/changes", "POST", {
      kind: "create",
      goal: { ...newGoal([]), targetAmount: 5 },
    });
    expect(tiny.status).toBe(400);
    const crossSite = await call(
      customer,
      "/api/goals/changes",
      "POST",
      { kind: "create", goal: newGoal([]) },
      "https://evil.example",
    );
    expect(crossSite.status).toBe(403);
  });

  it("lets only the owner withdraw a pending change", async () => {
    const { auth, data, userId, signIn, call } = await startApi();
    auth.users.upsertDemoAccount({
      username: "other",
      email: "other@example.com",
      name: "Other Customer",
      role: "customer",
      password: TEST_PASSWORD,
    });
    data.portfolio.seedDemoPortfolioIfEmpty(userId("other"), new Date("2026-12-04T00:00:00Z"));
    const mine = changeRequestSchema.parse(
      await (
        await call(await signIn("customer", "demo"), "/api/goals/changes", "POST", {
          kind: "create",
          goal: newGoal([]),
        })
      ).json(),
    );
    const other = await signIn("customer", "other");
    expect((await call(other, `/api/goals/changes/${mine.id}`, "DELETE")).status).toBe(404);
  });

  it("keeps the adviser API for bankers only", async () => {
    const { signIn, call } = await startApi();
    const customer = await signIn("customer", "demo");
    expect((await call(customer, "/api/adviser/queue")).status).toBe(403);
    expect(
      (await call(customer, "/api/adviser/changes/x/decision", "POST", { decision: "approve" })).status,
    ).toBe(403);
  });
});

describe("meeting prep (components 07 and 08)", () => {
  it("records prep time and questions, and shows them to the adviser", async () => {
    const { signIn, call, advance } = await startApi();
    const customer = await signIn("customer", "demo");
    const started = meetingSchema.parse(await (await call(customer, "/api/goals/prep/start", "POST")).json());
    expect(started.prep.status).toBe("in_progress");

    advance(4 * 60 * 1000);
    const done = meetingSchema.parse(
      await (
        await call(customer, "/api/goals/prep/complete", "POST", {
          questions: ["Should the education goal date move?"],
        })
      ).json(),
    );
    expect(done.prep).toMatchObject({ status: "completed", seconds: 240 });

    const queue = adviserQueueSchema.parse(
      await (await call(await signIn("banker", "staff"), "/api/adviser/queue")).json(),
    );
    const client = queue.clients.find((c) => c.customer.name === "Demo User");
    expect(client?.meeting?.prep.questions).toEqual(["Should the education goal date move?"]);
    expect(client?.goalsNeedingReview).toBe(1);
    expect(queue.metrics).toMatchObject({ meetingsUpcoming: 1, prepCompleted: 1, medianPrepSeconds: 240 });
  });

  it("limits the number of questions", async () => {
    const { signIn, call } = await startApi();
    const customer = await signIn("customer", "demo");
    const res = await call(customer, "/api/goals/prep/complete", "POST", {
      questions: Array.from({ length: 6 }, (_, i) => `Question ${i}`),
    });
    expect(res.status).toBe(400);
  });
});

describe("what's changed (component 06)", () => {
  it("lists target, date, value, projection and status changes", () => {
    const before = {
      asAt: "2026-11-01",
      allocatedValue: 100_000,
      adverse: 1,
      central: 200_000,
      favourable: 3,
      targetAmount: 250_000,
      targetDate: "2030-01-01",
      status: "behind" as const,
    };
    const after = {
      ...before,
      asAt: "2026-12-01",
      allocatedValue: 100_200,
      central: 260_000,
      status: "on_track" as const,
    };
    expect(diffSnapshots(before, after).map((i) => i.kind)).toEqual(["central", "status"]);
    expect(diffSnapshots(before, { ...after, targetAmount: 300_000, targetDate: "2031-01-01" })[0]).toEqual({
      kind: "target",
      from: 250_000,
      to: 300_000,
    });
  });
});
