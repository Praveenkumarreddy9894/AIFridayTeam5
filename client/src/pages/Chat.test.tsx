import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { routerFuture } from "@/app/router";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ChatPage } from "@/pages/Chat";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function renderChat() {
  const router = createMemoryRouter([{ path: "/chat", element: <ChatPage /> }], {
    initialEntries: ["/chat"],
  });
  render(
    <ThemeProvider>
      <RouterProvider router={router} future={routerFuture} />
    </ThemeProvider>,
  );
}

const input = () => screen.getByLabelText("Message Copilot");
const sendButton = () => screen.getByRole("button", { name: "Send message" });
const thread = () => screen.getByRole("list", { name: "Conversation" });

describe("ChatPage", () => {
  it("renders the greeting, a polite live thread and a disabled send button", () => {
    renderChat();
    expect(screen.getByRole("heading", { name: /Copilot/ })).toBeInTheDocument();
    expect(thread()).toHaveAttribute("aria-live", "polite");
    expect(within(thread()).getByText(/Hi, I'm Copilot/)).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
  });

  it("does not send whitespace-only messages", async () => {
    renderChat();
    const u = userEvent.setup();
    await u.type(input(), "   ");
    expect(sendButton()).toBeDisabled();
    await u.keyboard("{Enter}");
    expect(within(thread()).queryByText("You said:")).not.toBeInTheDocument();
  });

  it("sends a trimmed message, shows typing, then a labelled sample reply — without any network call", async () => {
    renderChat();
    const u = userEvent.setup();
    await u.type(input(), "  How much did I spend?  {Enter}");

    expect(within(thread()).getByText("How much did I spend?")).toBeInTheDocument();
    expect(input()).toHaveValue("");
    expect(screen.getByRole("status", { name: "Copilot is typing" })).toBeInTheDocument();

    expect(await within(thread()).findByText(/\[SAMPLE ANSWER\]/)).toBeInTheDocument();
    expect(within(thread()).getByText(/Reasoning · 3 steps/i)).toBeInTheDocument();
    expect(within(thread()).getByRole("list", { name: "Sources" })).toHaveTextContent("[1] Sample source");
    expect(screen.queryByRole("status", { name: "Copilot is typing" })).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends a suggested prompt when its chip is clicked", async () => {
    renderChat();
    const u = userEvent.setup();
    await u.click(screen.getByRole("button", { name: "Why was my last payment flagged?" }));
    expect(within(thread()).getByText("Why was my last payment flagged?")).toBeInTheDocument();
    expect(await within(thread()).findByText(/\[SAMPLE ANSWER\]/)).toBeInTheDocument();
  });

  it("records Approve as a decision and removes the action buttons", async () => {
    renderChat();
    const u = userEvent.setup();
    await u.type(input(), "Pay my card bill{Enter}");
    await u.click(await screen.findByRole("button", { name: "Approve" }));

    expect(within(thread()).getByText(/You approved this suggestion/)).toBeInTheDocument();
    expect(within(thread()).getByText("Approved")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Escalate" })).not.toBeInTheDocument();
  });

  it("caps message length", () => {
    renderChat();
    expect(input()).toHaveAttribute("maxLength", "2000");
  });
});
