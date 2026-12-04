import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { routes } from "@/app/router";
import { jsonResponse, renderRoutes } from "@/test/render";

const CUSTOMER = { id: "u_1", name: "[Sample Customer]", email: "c@example.test", role: "customer" };
const BANKER = { id: "u_2", name: "[Sample Banker]", email: "b@example.test", role: "banker" };
const READY = { state: "ready", retriever: "keyword", passages: 175, llm: null };
/** What GET /api/portfolio returns for this customer (read from SQLite on the server). */
const PORTFOLIO = {
  fixedDeposits: [
    {
      id: "fd_1",
      maskedNumber: "FD ••••2231",
      principal: 75_000,
      ratePct: 6.9,
      maturityDate: "2099-01-16",
      instruction: "not_given",
      interestEarnedFy: 3_105,
    },
    {
      id: "fd_2",
      maskedNumber: "FD ••••1024",
      principal: 125_000,
      ratePct: 7.1,
      maturityDate: "2099-07-02",
      instruction: "auto_renew",
      interestEarnedFy: 5_180,
    },
  ],
  recurringDeposits: [
    {
      id: "rd_1",
      maskedNumber: "RD ••••7781",
      monthlyInstalment: 3_000,
      ratePct: 6.75,
      instalmentsPaid: 12,
      instalmentsTotal: 60,
    },
  ],
  mutualFunds: [
    { id: "mf_1", fundName: "[Fund A]", invested: 40_000, currentValue: 47_500, monthlySip: 1_000 },
    { id: "mf_2", fundName: "[Fund B]", invested: 30_000, currentValue: 34_500, monthlySip: 1_000 },
    { id: "mf_3", fundName: "[Fund C]", invested: 15_000, currentValue: 18_000, monthlySip: 0 },
  ],
};

/** What GET /api/goals returns: two adviser-confirmed goals and a meeting next week. */
const MEETING = {
  id: "m_1",
  scheduledFor: "2026-12-11",
  prep: {
    status: "not_started",
    startedAt: null,
    completedAt: null,
    seconds: null,
    questions: [] as string[],
  },
};
const GOALS = {
  asAt: "2026-12-04",
  goals: [
    {
      id: "g_home",
      name: "Home down payment",
      targetAmount: 250_000,
      targetDate: "2029-12-04",
      holdingIds: ["fd_1", "fd_2", "mf_3"],
      lastReviewedAt: "2025-10-04",
      needsReview: true,
      projection: {
        allocatedValue: 218_000,
        adverse: 258_000,
        central: 268_000,
        favourable: 275_000,
        status: "on_track",
      },
      whatsChanged: null,
      pendingChange: null,
    },
    {
      id: "g_edu",
      name: "Child's higher education",
      targetAmount: 1_500_000,
      targetDate: "2036-12-04",
      holdingIds: ["mf_1", "mf_2", "rd_1"],
      lastReviewedAt: "2026-10-04",
      needsReview: false,
      projection: {
        allocatedValue: 118_000,
        adverse: 900_000,
        central: 1_200_000,
        favourable: 1_450_000,
        status: "behind",
      },
      whatsChanged: { since: "2026-11-04", items: [{ kind: "value", from: 111_500, to: 118_000 }] },
      pendingChange: null,
    },
  ],
  pendingNewGoals: [],
  recentDecisions: [],
  meeting: MEETING,
};

const PENDING_CHANGE = {
  id: "r_1",
  kind: "update",
  goalId: "g_edu",
  proposed: {
    name: "Child's higher education",
    targetAmount: 1_200_000,
    targetDate: "2036-12-04",
    holdingIds: ["mf_1", "mf_2", "rd_1"],
  },
  status: "pending",
  submittedAt: "2026-12-04T10:00:00.000Z",
  decidedAt: null,
  adviserNote: null,
};
const ADVISER_QUEUE = {
  asAt: "2026-12-04",
  clients: [
    {
      customer: { id: "u_1", name: "[Sample Customer]" },
      meeting: {
        ...MEETING,
        prep: {
          status: "completed",
          startedAt: "2026-12-04T10:00:00.000Z",
          completedAt: "2026-12-04T10:03:00.000Z",
          seconds: 180,
          questions: ["Can we move the education date?"],
        },
      },
      goalCount: 2,
      goalsNeedingReview: 1,
      pendingChanges: [
        {
          request: PENDING_CHANGE,
          current: { ...PENDING_CHANGE.proposed, targetAmount: 1_500_000 },
          proposedHoldings: ["[Fund A]", "[Fund B]", "RD ••••7781"],
          currentHoldings: ["[Fund A]", "[Fund B]", "RD ••••7781"],
        },
      ],
    },
  ],
  metrics: { meetingsUpcoming: 1, prepCompleted: 1, pendingChanges: 1, medianPrepSeconds: 180 },
};

type Call = { url: string; method: string; body: unknown };
const fetchMock = vi.fn<typeof fetch>();
let portfolioResponse: () => Response;
let me: typeof CUSTOMER;
let calls: Call[];

beforeEach(() => {
  portfolioResponse = () => jsonResponse(PORTFOLIO);
  me = CUSTOMER;
  calls = [];
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (url === "/api/auth/me") return jsonResponse(me);
    if (url === "/api/copilot/status") return jsonResponse(READY);
    if (url === "/api/portfolio") return portfolioResponse();
    if (url === "/api/goals") return jsonResponse(GOALS);
    if (url === "/api/goals/changes" && method === "POST")
      return jsonResponse({ ...PENDING_CHANGE, kind: "reconfirm", goalId: "g_home" }, { status: 201 });
    if (url === "/api/goals/prep/start")
      return jsonResponse({
        ...MEETING,
        prep: { ...MEETING.prep, status: "in_progress", startedAt: "2026-12-04T10:00:00.000Z" },
      });
    if (url === "/api/goals/prep/complete") return jsonResponse(ADVISER_QUEUE.clients[0]?.meeting);
    if (url === "/api/adviser/queue") return jsonResponse(ADVISER_QUEUE);
    if (url === "/api/adviser/changes/r_1/decision")
      return jsonResponse({ ...PENDING_CHANGE, status: "approved", decidedAt: "2026-12-04T11:00:00.000Z" });
    return jsonResponse({ error: "Not found" }, { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const goalCard = (name: string) => within(screen.getByRole("listitem", { name }));

describe("customer dashboard", () => {
  it("shows the portfolio split across FD, mutual funds and RD", async () => {
    renderRoutes(routes, "/");
    const holdings = await screen.findByRole("list", { name: "Holdings by product" });
    const items = within(holdings).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent(/Fixed deposits.*₹2,00,000/);
    expect(items[1]).toHaveTextContent(/Mutual funds.*₹1,00,000/);
    expect(items[2]).toHaveTextContent(/Recurring deposit.*₹36,000/);
    // Hero tile and the portfolio tile both show the total.
    expect(screen.getAllByText("₹3,36,000").length).toBeGreaterThanOrEqual(2);
    expect(fetchMock).toHaveBeenCalledWith("/api/portfolio", expect.anything());
  });

  it("lists the customer's FDs from the API with the next maturity and interest earned", async () => {
    renderRoutes(routes, "/");
    const fdTile = (await screen.findByRole("heading", { name: "Your fixed deposits" })).closest("section");
    if (!fdTile) throw new Error("FD tile not found");
    const rows = within(fdTile).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent(/FD ••••2231.*₹75,000.*6\.90%.*16 Jan 2099.*Not given/);
    expect(rows[2]).toHaveTextContent(/FD ••••1024.*₹1,25,000.*7\.10%.*2 Jul 2099.*Auto-renew/);
    expect(screen.getByText("Instruction needed")).toBeInTheDocument();
    expect(screen.getByText("₹8,285")).toBeInTheDocument();
  });

  it("shows an error with a retry when the portfolio can't be loaded", async () => {
    portfolioResponse = () => jsonResponse({ error: "Something went wrong on the server." }, { status: 500 });
    renderRoutes(routes, "/");
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't load your portfolio.");

    portfolioResponse = () => jsonResponse(PORTFOLIO);
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("list", { name: "Holdings by product" })).toBeInTheDocument();
  });

  it("shows each goal as a card with status, scenario range, as-at date and what's changed", async () => {
    renderRoutes(routes, "/");
    const list = await screen.findByRole("list", { name: "Goals" });
    expect(within(list).getAllByRole("listitem", { name: /./ })).toHaveLength(2);

    const home = goalCard("Home down payment");
    expect(home.getByText("On track*")).toBeInTheDocument();
    expect(home.getByText(/Not reviewed with your adviser for over 12 months/)).toBeInTheDocument();
    expect(home.getByText("₹2,58,000")).toBeInTheDocument(); // adverse
    expect(home.getByText("₹2,75,000")).toBeInTheDocument(); // favourable
    expect(home.getByText(/As at 4 Dec 2026 · Discuss with your adviser/)).toBeInTheDocument();

    const edu = goalCard("Child's higher education");
    expect(edu.getByText("Behind*")).toBeInTheDocument();
    expect(edu.getByText("What's changed since 4 Nov 2026")).toBeInTheDocument();
    expect(edu.getByText(/worth ₹6,500 more than before/)).toBeInTheDocument();
  });

  it("gives information, not product recommendations (R1)", async () => {
    renderRoutes(routes, "/");
    await screen.findByRole("list", { name: "Goals" });
    expect(screen.queryByText(/a month to your RD/)).not.toBeInTheDocument();
    expect(screen.queryByText(/in a new FD today/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/not guaranteed, and not financial advice/).length).toBeGreaterThan(0);
  });

  it("sends a stale goal to the adviser to confirm it is still correct", async () => {
    renderRoutes(routes, "/");
    await screen.findByRole("list", { name: "Goals" });
    await userEvent
      .setup()
      .click(goalCard("Home down payment").getByRole("button", { name: "It's still correct" }));
    await waitFor(() =>
      expect(calls).toContainEqual({
        url: "/api/goals/changes",
        method: "POST",
        body: { kind: "reconfirm", goalId: "g_home" },
      }),
    );
  });

  it("projects the chosen goal from its own holdings, as a table too", async () => {
    renderRoutes(routes, "/");
    await screen.findByRole("list", { name: "Goals" });
    expect(screen.getByRole("heading", { name: "Projection: Home down payment" })).toBeInTheDocument();
    await userEvent
      .setup()
      .click(goalCard("Child's higher education").getByRole("button", { name: "Show projection" }));
    expect(screen.getByRole("heading", { name: "Projection: Child's higher education" })).toBeInTheDocument();
    const table = screen.getByRole("table", { name: /Projected value by year against a goal of ₹15,00,000/ });
    // Header + today + each year to the goal date.
    expect(within(table).getAllByRole("row").length).toBeGreaterThanOrEqual(11);
  });

  it("suggests what it would take to reach a goal that is behind, with a chart", async () => {
    renderRoutes(routes, "/");
    await screen.findByRole("list", { name: "Goals" });
    await userEvent
      .setup()
      .click(goalCard("Child's higher education").getByRole("button", { name: "Show projection" }));

    const options = within(screen.getByRole("list", { name: "Ways to close the gap" }));
    expect(options.getAllByRole("listitem")).toHaveLength(3);
    expect(options.getByText(/^Save ₹[\d,]+ more each month$/)).toBeInTheDocument();
    expect(options.getByText(/^Add ₹[\d,]+ once, today$/)).toBeInTheDocument();
    expect(options.getByText(/^Or allow until \d{1,2} \w{3} \d{4}$/)).toBeInTheDocument();
    expect(screen.getByText(/not a recommendation of any product or amount/)).toBeInTheDocument();

    const figure = screen.getByRole("figure", { name: /Path to your target: Child's higher education/ });
    expect(within(figure).getByRole("list", { name: "Chart legend" })).toHaveTextContent(
      /Current path.*With extra each month.*With one-time top-up/,
    );
    const table = within(figure).getByRole("table", { name: /Path to a target of ₹15,00,000/ });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((h) => h.textContent),
    ).toEqual([
      "Year",
      "Current path",
      "With extra each month",
      "With one-time top-up",
      "Adverse",
      "Favourable",
    ]);
  });

  it("reads the chart's values by keyboard", async () => {
    renderRoutes(routes, "/");
    await screen.findByRole("list", { name: "Goals" });
    const plot = screen.getByRole("slider", { name: /Path to ₹2,50,000/ });
    const u = userEvent.setup();
    plot.focus();
    await u.keyboard("{Home}");
    expect(within(plot).getByRole("status")).toHaveTextContent(/Today.*Current path/);
    expect(plot).toHaveAttribute("aria-valuetext", expect.stringMatching(/^Today: current path ₹/));
    await u.keyboard("{ArrowRight}");
    expect(plot).toHaveAttribute("aria-valuetext", expect.stringMatching(/^Year 1: current path ₹/));
  });

  it("shows the buffer instead of suggestions when a goal is on track", async () => {
    renderRoutes(routes, "/");
    await screen.findByRole("list", { name: "Goals" });
    expect(screen.getByText(/ahead of your target/)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Ways to close the gap" })).not.toBeInTheDocument();
  });

  it("links to meeting prep from the next-meeting tile", async () => {
    renderRoutes(routes, "/");
    expect(await screen.findByRole("heading", { name: "Next meeting: 11 Dec 2026" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Prepare for the meeting/ })).toHaveAttribute("href", "/prep");
  });
});

describe("meeting prep", () => {
  it("starts the prep clock and sends the questions to the adviser", async () => {
    renderRoutes(routes, "/prep");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Prepare for your adviser meeting" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(calls.some((c) => c.url === "/api/goals/prep/start")).toBe(true));

    const u = userEvent.setup();
    await u.type(await screen.findByLabelText("Question 1"), "Can we move the date?");
    await u.click(screen.getByRole("button", { name: /Add a question/ }));
    await u.click(screen.getByRole("button", { name: /Send to my adviser/ }));
    await waitFor(() =>
      expect(calls).toContainEqual({
        url: "/api/goals/prep/complete",
        method: "POST",
        body: { questions: ["Can we move the date?"] },
      }),
    );
  });
});

describe("goal form", () => {
  it("validates the goal and won't offer holdings set aside for another goal", async () => {
    renderRoutes(routes, "/goals/new");
    const name = await screen.findByLabelText(/What are you saving for/);
    expect(screen.getByRole("checkbox", { name: /FD ••••2231/ })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /Fund A/ })).toBeDisabled();

    await userEvent.setup().click(screen.getByRole("button", { name: /Send to adviser/ }));
    expect(await screen.findByText("Give the goal a name")).toBeInTheDocument();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Choose a goal date")).toBeInTheDocument();
    expect(calls.some((c) => c.url === "/api/goals/changes")).toBe(false);
  });
});

describe("banker dashboard", () => {
  it("shows prep status and questions, and confirms a goal change", async () => {
    me = BANKER;
    renderRoutes(routes, "/");
    const prepTile = (await screen.findByRole("heading", { name: "Upcoming client meetings" })).closest(
      "section",
    );
    if (!prepTile) throw new Error("prep tile not found");
    expect(within(prepTile).getByText("Prep complete")).toBeInTheDocument();
    expect(within(prepTile).getByText("3:00")).toBeInTheDocument();
    expect(within(prepTile).getByText("Can we move the education date?")).toBeInTheDocument();

    const changes = screen.getByRole("list", { name: "Goal changes waiting for validation" });
    expect(within(changes).getByText("₹15,00,000")).toBeInTheDocument();
    expect(within(changes).getByText("₹12,00,000")).toBeInTheDocument();

    const u = userEvent.setup();
    await u.type(within(changes).getByLabelText(/Note to client/), "Agreed at our call.");
    await u.click(within(changes).getByRole("button", { name: /Confirm/ }));
    await waitFor(() =>
      expect(calls).toContainEqual({
        url: "/api/adviser/changes/r_1/decision",
        method: "POST",
        body: { decision: "approve", note: "Agreed at our call." },
      }),
    );
  });
});

describe("floating Copilot chat", () => {
  it("opens from the floating button and closes with Escape", async () => {
    renderRoutes(routes, "/");
    const u = userEvent.setup();
    await u.click(await screen.findByRole("button", { name: "Open Agent chat" }));

    const dialog = await screen.findByRole("dialog", { name: "Agent" });
    expect(within(dialog).getByLabelText("Message Copilot")).toHaveFocus();
    expect(within(dialog).getByRole("list", { name: "Conversation" })).toBeInTheDocument();

    await u.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Open Agent chat" })).toBeInTheDocument();
  });

  it("is not shown on the full-page chat", async () => {
    renderRoutes(routes, "/chat");
    expect(await screen.findByRole("heading", { level: 1, name: /Agent/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open Agent chat" })).not.toBeInTheDocument();
  });
});
