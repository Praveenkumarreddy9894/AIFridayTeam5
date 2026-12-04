import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { routes } from "@/app/router";
import { jsonResponse, renderRoutes } from "@/test/render";

const CUSTOMER = { id: "u_1", name: "[Sample Customer]", email: "c@example.test", role: "customer" };
const READY = { state: "ready", retriever: "keyword", passages: 175, llm: null };

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input) => {
    const url = String(input);
    if (url === "/api/auth/me") return jsonResponse(CUSTOMER);
    if (url === "/api/copilot/status") return jsonResponse(READY);
    return jsonResponse({ error: "Not found" }, { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function planner(): HTMLElement {
  const tile = screen
    .getByRole("heading", { name: "Will your current investments reach your goal?" })
    .closest("section");
  if (!tile) throw new Error("Goal planner tile not found");
  return tile;
}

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
  });

  it("flags a shortfall for ₹10 lakh in 5 years and says how much more to invest", async () => {
    renderRoutes(routes, "/");
    await screen.findByRole("list", { name: "Holdings by product" });
    const tile = planner();
    expect(within(tile).getByText("Shortfall")).toBeInTheDocument();
    expect(
      within(tile).getByRole("heading", {
        level: 3,
        name: /Not yet: you're ₹[\d,]+ short of ₹10L in 5 years/,
      }),
    ).toBeInTheDocument();
    expect(within(tile).getByText(/^Add ₹[\d,]+ a month to your RD$/)).toBeInTheDocument();
    expect(within(tile).getByText(/^Put ₹[\d,]+ in a new FD today$/)).toBeInTheDocument();
    expect(within(tile).getByRole("progressbar", { name: "Progress toward goal" })).toBeInTheDocument();
  });

  it("recalculates when the goal changes, and validates the input", async () => {
    renderRoutes(routes, "/");
    await screen.findByRole("list", { name: "Holdings by product" });
    const u = userEvent.setup();
    const amount = screen.getByLabelText("Goal amount (₹)");

    await u.clear(amount);
    await u.type(amount, "500000");
    await waitFor(() => expect(within(planner()).getByText("On track")).toBeInTheDocument());
    expect(within(planner()).queryByText(/a month to your RD/)).not.toBeInTheDocument();

    await u.clear(amount);
    await u.type(amount, "5");
    expect(await screen.findByText("Goal must be at least ₹10,000")).toBeInTheDocument();
    expect(amount).toHaveAttribute("aria-invalid", "true");
    // The last valid plan stays on screen.
    expect(within(planner()).getByText("On track")).toBeInTheDocument();
  });

  it("offers the projection as a table", async () => {
    renderRoutes(routes, "/");
    await screen.findByRole("list", { name: "Holdings by product" });
    const table = within(planner()).getByRole("table", { name: /Projected value by year/ });
    // Header + today + 5 years.
    expect(within(table).getAllByRole("row")).toHaveLength(7);
  });
});

describe("floating Copilot chat", () => {
  it("opens from the floating button and closes with Escape", async () => {
    renderRoutes(routes, "/");
    const u = userEvent.setup();
    await u.click(await screen.findByRole("button", { name: "Open FD Copilot chat" }));

    const dialog = await screen.findByRole("dialog", { name: "FD Copilot" });
    expect(within(dialog).getByLabelText("Message Copilot")).toHaveFocus();
    expect(within(dialog).getByRole("list", { name: "Conversation" })).toBeInTheDocument();

    await u.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Open FD Copilot chat" })).toBeInTheDocument();
  });

  it("is not shown on the full-page chat", async () => {
    renderRoutes(routes, "/chat");
    expect(await screen.findByRole("heading", { level: 1, name: /FD Copilot/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open FD Copilot chat" })).not.toBeInTheDocument();
  });
});
