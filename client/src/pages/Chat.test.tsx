import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CopilotAnswer } from "@app/shared";
import { CopilotProvider } from "@/copilot/CopilotProvider";
import { ChatPage } from "@/pages/Chat";
import { renderRoutes } from "@/test/render";

const fetchMock = vi.fn<typeof fetch>();

const ME = { id: "u_1", name: "[Sample Customer]", email: "c@example.test", role: "customer" };

const READY = { state: "ready", retriever: "in-memory vectors", passages: 175, llm: "claude via gateway" };

const ANSWER: CopilotAnswer = {
  answer: "Interest is paid at the applicable rate minus a 1.0% penalty [1].",
  steps: [
    "Searched 175 knowledge-base passages using in-memory vectors",
    "Kept the 8 closest passages (best match: premature_withdrawal_and_closure.md)",
    "Asked claude via gateway to answer only from those passages, citing each fact",
  ],
  sources: [
    {
      ref: 1,
      source: "premature_withdrawal_and_closure.md",
      score: 0.812,
      excerpt: "A customer may close a fixed deposit before maturity…",
    },
  ],
  mode: "llm",
  retriever: "in-memory vectors",
};

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" }, ...init });

type Handler = (body: unknown) => Response | Promise<Response>;

/** Routes fetch by path: status is always ready unless overridden; /ask uses `onAsk`. */
function mockApi(onAsk: Handler, status: () => Response = () => json(READY)) {
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input);
    if (url === "/api/auth/me") return json(ME);
    if (url === "/api/copilot/status") return status();
    if (url === "/api/copilot/ask") return onAsk(JSON.parse(String(init?.body)));
    return json({ error: "Not found" }, { status: 404 });
  });
}

const askCalls = () => fetchMock.mock.calls.filter(([url]) => String(url) === "/api/copilot/ask");

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function renderChat() {
  renderRoutes(
    [
      {
        path: "/chat",
        element: (
          <CopilotProvider>
            <ChatPage />
          </CopilotProvider>
        ),
      },
    ],
    "/chat",
  );
}

const input = () => screen.getByLabelText("Message Copilot");
const sendButton = () => screen.getByRole("button", { name: "Send message" });
const thread = () => screen.getByRole("list", { name: "Conversation" });

describe("ChatPage", () => {
  it("renders the greeting, a polite live thread, the KB status and a disabled send button", async () => {
    mockApi(() => json(ANSWER));
    renderChat();
    expect(screen.getByRole("heading", { name: /FD Copilot/ })).toBeInTheDocument();
    expect(thread()).toHaveAttribute("aria-live", "polite");
    expect(within(thread()).getByText(/Hi, I'm the FD Copilot/)).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
    expect(await screen.findByText(/175 passages/)).toBeInTheDocument();
    expect(screen.getByText("AI answers")).toBeInTheDocument();
  });

  it("does not send whitespace-only messages", async () => {
    mockApi(() => json(ANSWER));
    renderChat();
    const u = userEvent.setup();
    await u.type(input(), "   ");
    expect(sendButton()).toBeDisabled();
    await u.keyboard("{Enter}");
    expect(within(thread()).queryByText("You said:")).not.toBeInTheDocument();
    expect(askCalls()).toHaveLength(0);
  });

  it("posts the trimmed question and renders steps, answer and cited sources", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    mockApi(async () => {
      await gate;
      return json(ANSWER);
    });
    renderChat();
    const u = userEvent.setup();
    await u.type(input(), "  What is the penalty for breaking an FD?  {Enter}");

    expect(within(thread()).getByText("What is the penalty for breaking an FD?")).toBeInTheDocument();
    expect(input()).toHaveValue("");
    expect(screen.getByRole("status", { name: /searching the knowledge base/ })).toBeInTheDocument();
    release();

    expect(await within(thread()).findByText(/minus a 1.0% penalty \[1\]/)).toBeInTheDocument();
    expect(within(thread()).getByText(/Reasoning · 3 steps/i)).toBeInTheDocument();
    expect(within(thread()).getByRole("list", { name: "Sources" })).toHaveTextContent(
      "[1] premature_withdrawal_and_closure.md",
    );
    expect(screen.queryByRole("status", { name: /searching/ })).not.toBeInTheDocument();

    const [, init] = askCalls()[0] ?? [];
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ question: "What is the penalty for breaking an FD?" });
  });

  it("sends a suggested question when its chip is clicked", async () => {
    mockApi(() => json(ANSWER));
    renderChat();
    const u = userEvent.setup();
    await u.click(screen.getByRole("button", { name: "What is the penalty for premature withdrawal?" }));
    expect(within(thread()).getByText("What is the penalty for premature withdrawal?")).toBeInTheDocument();
    expect(await within(thread()).findByText(/minus a 1.0% penalty/)).toBeInTheDocument();
  });

  it("records Approve as a decision and removes the action buttons", async () => {
    mockApi(() => json(ANSWER));
    renderChat();
    const u = userEvent.setup();
    await u.type(input(), "Penalty?{Enter}");
    await u.click(await screen.findByRole("button", { name: "Approve" }));

    expect(within(thread()).getByText(/You approved this answer/)).toBeInTheDocument();
    expect(within(thread()).getByText("Approved")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Escalate" })).not.toBeInTheDocument();
  });

  it("shows the server's error message and lets the user retry", async () => {
    let calls = 0;
    mockApi(() =>
      ++calls === 1
        ? json(
            { error: "The knowledge base is still being indexed. Try again in a few seconds." },
            { status: 503, headers: { "Content-Type": "application/json", "Retry-After": "5" } },
          )
        : json(ANSWER),
    );
    renderChat();
    const u = userEvent.setup();
    await u.type(input(), "Penalty?{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent(/still being indexed/);
    await u.click(screen.getByRole("button", { name: "Retry" }));
    expect(await within(thread()).findByText(/minus a 1.0% penalty/)).toBeInTheDocument();
    expect(askCalls()).toHaveLength(2);
  });

  it("explains a network failure", async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url) === "/api/copilot/status"
        ? json(READY)
        : String(url) === "/api/auth/me"
          ? json(ME)
          : Promise.reject(new TypeError("Failed to fetch")),
    );
    renderChat();
    const u = userEvent.setup();
    await u.type(input(), "Penalty?{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't reach the server/);
  });

  it("flags retrieval-only mode when the server has no LLM key", async () => {
    mockApi(
      () => json({ ...ANSWER, mode: "retrieval-only" }),
      () => json({ ...READY, llm: null }),
    );
    renderChat();
    expect(await screen.findByText("Retrieval only")).toBeInTheDocument();
    const u = userEvent.setup();
    await u.type(input(), "Penalty?{Enter}");
    expect(await within(thread()).findByText(/Retrieval-only mode/)).toBeInTheDocument();
  });

  it("shows when the knowledge base is unavailable", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    renderChat();
    await waitFor(() => expect(screen.getByText("Knowledge base unavailable")).toBeInTheDocument());
  });

  it("caps message length", () => {
    mockApi(() => json(ANSWER));
    renderChat();
    expect(input()).toHaveAttribute("maxLength", "2000");
  });
});
