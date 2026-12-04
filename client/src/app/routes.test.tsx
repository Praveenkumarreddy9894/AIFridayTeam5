import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { routes } from "@/app/router";
import { jsonResponse, renderRoutes } from "@/test/render";

const CUSTOMER = { id: "u_1", name: "[Sample Customer]", email: "c@example.test", role: "customer" };
const BANKER = { id: "u_2", name: "[Sample Banker]", email: "b@example.test", role: "banker" };

const fetchMock = vi.fn<typeof fetch>();

/** `me` = the signed-in user, or null for signed out. */
function mockServer(me: typeof CUSTOMER | null) {
  let current = me;
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input);
    if (url === "/api/auth/me") {
      return current ? jsonResponse(current) : jsonResponse({ error: "Not signed in." }, { status: 401 });
    }
    if (url === "/api/auth/logout" && init?.method === "POST") {
      current = null;
      return new Response(null, { status: 204 });
    }
    if (url === "/api/copilot/status") return jsonResponse({ state: "indexing" });
    if (url === "/api/portfolio")
      return jsonResponse({ fixedDeposits: [], recurringDeposits: [], mutualFunds: [] });
    return jsonResponse({ error: "Not found" }, { status: 404 });
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("routing and the sign-in gate", () => {
  it("shows the login page first when signed out", async () => {
    mockServer(null);
    const { router } = renderRoutes(routes, "/");
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(router.state.location.search).toBe("");
  });

  it("remembers the protected page the visitor asked for", async () => {
    mockServer(null);
    const { router } = renderRoutes(routes, "/chat");
    await screen.findByRole("heading", { name: "Welcome back" });
    expect(router.state.location.search).toBe("?redirect=%2Fchat");
  });

  it("after signing in, returns to the page originally asked for", async () => {
    mockServer(null);
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === "/api/auth/login") return jsonResponse(CUSTOMER);
      if (url === "/api/auth/me") return jsonResponse({ error: "Not signed in." }, { status: 401 });
      if (url === "/api/copilot/status") return jsonResponse({ state: "indexing" });
      if (url === "/api/portfolio")
        return jsonResponse({ fixedDeposits: [], recurringDeposits: [], mutualFunds: [] });
      return jsonResponse({ error: "Not found" }, { status: 404 });
    });
    const { router } = renderRoutes(routes, "/chat");
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText(/^Customer ID or email/), "customer");
    await u.type(screen.getByLabelText(/^Password/), "a-password-here");
    await u.click(screen.getByRole("button", { name: /sign in as customer/i }));
    expect(await screen.findByRole("heading", { name: /Agent/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/chat");
  });

  it("shows the customer dashboard to a customer", async () => {
    mockServer(CUSTOMER);
    renderRoutes(routes, "/");
    expect(await screen.findByRole("heading", { name: "Your fixed deposits" })).toBeInTheDocument();
    expect(screen.getByText("Customer")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Maturity queue" })).not.toBeInTheDocument();
  });

  it("shows the branch dashboard to a banker", async () => {
    mockServer(BANKER);
    renderRoutes(routes, "/");
    expect(await screen.findByRole("heading", { name: "Maturity queue" })).toBeInTheDocument();
    expect(screen.getByText("Banker")).toBeInTheDocument();
  });

  it("sends a signed-in user away from /login", async () => {
    mockServer(CUSTOMER);
    const { router } = renderRoutes(routes, "/login");
    await screen.findByRole("heading", { name: "Your fixed deposits" });
    expect(router.state.location.pathname).toBe("/");
  });

  it("signs out and returns to the login page", async () => {
    mockServer(BANKER);
    const { router } = renderRoutes(routes, "/");
    await userEvent.setup().click(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(
      fetchMock.mock.calls.some(([u, i]) => String(u) === "/api/auth/logout" && i?.method === "POST"),
    ).toBe(true);
  });

  it.each([
    ["/forgot-password", "Reset your password"],
    ["/register", "Open an account"],
    ["/help", "Help & support"],
    ["/security", "Security"],
    ["/privacy", "Privacy notice"],
    ["/terms", "Terms of use"],
    ["/no-such-page", "We couldn't find that page"],
  ])("%s renders without signing in", async (url, heading) => {
    mockServer(null);
    renderRoutes(routes, url);
    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
  });

  it("every link on the login page leads to a real page", async () => {
    mockServer(null);
    const { router } = renderRoutes(routes, "/login");
    await screen.findByRole("heading", { name: "Welcome back" });
    const known = new Set([
      "/login",
      "/forgot-password",
      "/register",
      "/help",
      "/security",
      "/privacy",
      "/terms",
    ]);
    const hrefs = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href") ?? "")
      .filter((href) => !href.startsWith("#")) // in-page skip link
      .map((href) => new URL(href, "http://x").pathname);
    expect(hrefs.length).toBeGreaterThan(5);
    for (const path of hrefs) expect(known, path).toContain(path);
    expect(router.state.location.pathname).toBe("/login");
  });
});

describe("forms on the public pages", () => {
  it("forgot password confirms without revealing whether the account exists", async () => {
    mockServer(null);
    renderRoutes(routes, "/forgot-password?as=banker");
    const u = userEvent.setup();
    await u.click(await screen.findByRole("button", { name: "Send reset instructions" }));
    expect(screen.getByText("Enter your ID or email")).toBeInTheDocument();
    await u.type(screen.getByLabelText(/^Employee ID or email/), "E1234");
    await u.click(screen.getByRole("button", { name: "Send reset instructions" }));
    expect(screen.getByText(/If an account matches those details/)).toBeInTheDocument();
  });

  it("open an account validates and confirms", async () => {
    mockServer(null);
    renderRoutes(routes, "/register");
    const u = userEvent.setup();
    await u.click(await screen.findByRole("button", { name: "Request a call back" }));
    expect(screen.getByText("Accept the terms to continue")).toBeInTheDocument();
    expect(screen.getByText("Enter a 10-digit Indian mobile number")).toBeInTheDocument();

    await u.type(screen.getByLabelText(/^Full name/), "Sample Name");
    await u.type(screen.getByLabelText(/^Email/), "sample@example.test");
    await u.type(screen.getByLabelText(/^Mobile number/), "9876543210");
    await u.click(screen.getByRole("checkbox"));
    await u.click(screen.getByRole("button", { name: "Request a call back" }));
    expect(within(screen.getByRole("status")).getByText(/we've got your request/)).toBeInTheDocument();
  });
});
