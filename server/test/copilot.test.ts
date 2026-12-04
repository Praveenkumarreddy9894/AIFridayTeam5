import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { copilotAnswerSchema } from "@app/shared";
import { createApp } from "../src/app";
import { LlmError, type Answerer } from "../src/rag/llm";
import { createRagService, type RagDeps } from "../src/rag/service";
import { TEST_ORIGIN, TEST_PASSWORD, testAuthDeps, testDataDeps } from "./authHelpers";
import { testRagConfig } from "./rag/helpers";

const servers: Server[] = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
});

async function listen(server: Server): Promise<string> {
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

async function startApi(env: Record<string, string> = {}, deps: Partial<RagDeps> = {}, start = true) {
  const rag = createRagService(testRagConfig(env), () => {}, deps);
  if (start) await rag.start();
  const auth = testAuthDeps();
  const base = await listen(
    createServer(createApp({ rag, auth, ...testDataDeps(auth.users), exposeSearch: true })),
  );
  // The Copilot API requires a session: sign in once as the demo customer.
  const signIn = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: TEST_ORIGIN },
    body: JSON.stringify({
      portal: "customer",
      identifier: "demo",
      password: TEST_PASSWORD,
      remember: false,
    }),
  });
  const cookie = signIn.headers.get("set-cookie")?.split(";")[0] ?? "";
  const post = (path: string, body: unknown, withSession = true) =>
    fetch(base + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(withSession ? { Cookie: cookie } : {}) },
      body: JSON.stringify(body),
    });
  const get = (path: string) => fetch(base + path, { headers: { Cookie: cookie } });
  return { rag, base, post, get };
}

const fakeAnswerer =
  (impl: Answerer["answer"]): RagDeps["createAnswerer"] =>
  () => ({ label: "fake-llm", answer: impl });

describe("POST /api/copilot/ask", () => {
  it("requires a signed-in user", async () => {
    const { post, base } = await startApi();
    expect((await post("/api/copilot/ask", { question: "penalty?" }, false)).status).toBe(401);
    expect((await fetch(`${base}/api/copilot/status`)).status).toBe(401);
  });

  it("validates the question", async () => {
    const { post } = await startApi();
    for (const body of [{}, { question: "   " }, { question: "x".repeat(2001) }]) {
      const res = await post("/api/copilot/ask", body);
      expect(res.status).toBe(400);
      expect(await res.json()).toHaveProperty("error");
    }
  });

  it("returns 503 + Retry-After while the knowledge base is indexing", async () => {
    const { post } = await startApi({}, {}, false);
    const res = await post("/api/copilot/ask", { question: "penalty?" });
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("5");
  });

  it("answers from retrieved passages when no LLM is configured", async () => {
    const { post, get } = await startApi();
    const status = await (await get("/api/copilot/status")).json();
    expect(status).toMatchObject({ state: "ready", retriever: "keyword (BM25)", llm: null });

    const res = await post("/api/copilot/ask", { question: "What is the penalty for premature withdrawal?" });
    expect(res.status).toBe(200);
    const body = copilotAnswerSchema.parse(await res.json());
    expect(body.mode).toBe("retrieval-only");
    expect(body.sources[0]?.source).toBe("premature_withdrawal_and_closure.md");
    expect(body.answer).toContain("[1]");
    expect(body.steps).toHaveLength(3);
  });

  it("passes the question and passages to the LLM and keeps only cited sources", async () => {
    let seen: { question: string; n: number } | undefined;
    const { post } = await startApi(
      { ANTHROPIC_API_KEY: "test-key" },
      {
        createAnswerer: fakeAnswerer(async (question, hits) => {
          seen = { question, n: hits.length };
          return "A penalty of 1.0% per annum applies [1].";
        }),
      },
    );
    const body = copilotAnswerSchema.parse(
      await (await post("/api/copilot/ask", { question: "  premature withdrawal penalty  " })).json(),
    );
    expect(seen?.question).toBe("premature withdrawal penalty");
    expect(seen?.n).toBeGreaterThan(1);
    expect(body).toMatchObject({ mode: "llm", answer: "A penalty of 1.0% per annum applies [1]." });
    expect(body.sources.map((s) => s.ref)).toEqual([1]);
    expect(body.steps.at(-1)).toContain("fake-llm");
  });

  it("maps LLM failures to safe client errors", async () => {
    const { post } = await startApi(
      { ANTHROPIC_API_KEY: "test-key" },
      { createAnswerer: fakeAnswerer(async () => Promise.reject(new LlmError("bad key", "auth"))) },
    );
    const res = await post("/api/copilot/ask", { question: "premature withdrawal" });
    expect(res.status).toBe(502);
    expect(((await res.json()) as { error: string }).error).toMatch(/API key/);
  });

  it("says so when nothing in the knowledge base matches", async () => {
    const { post } = await startApi();
    const body = copilotAnswerSchema.parse(
      await (await post("/api/copilot/ask", { question: "zzzqqq" })).json(),
    );
    expect(body.sources).toEqual([]);
    expect(body.answer).toMatch(/couldn't find/);
  });
});

describe("real Anthropic SDK against an Anthropic-compatible gateway", () => {
  let gatewayUrl: string;
  let lastRequest: {
    url?: string;
    apiKey?: string;
    body?: { model: string; system: string; messages: { content: string }[] };
  };
  let gateway: Server;

  beforeAll(async () => {
    gateway = createServer((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        lastRequest = {
          url: req.url,
          apiKey:
            (req.headers["x-api-key"] as string | undefined) ??
            req.headers.authorization?.replace(/^Bearer /, ""),
          body: JSON.parse(raw),
        };
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            id: "msg_test",
            type: "message",
            role: "assistant",
            model: lastRequest.body?.model,
            content: [{ type: "text", text: "Interest is paid minus a 1.0% penalty [1]." }],
            stop_reason: "end_turn",
            stop_sequence: null,
            usage: { input_tokens: 10, output_tokens: 10 },
          }),
        );
      });
    });
    await new Promise<void>((r) => gateway.listen(0, "127.0.0.1", r));
    gatewayUrl = `http://127.0.0.1:${(gateway.address() as AddressInfo).port}`;
  });
  afterAll(() => gateway.close());

  it("sends the RAG prompt to /v1/messages with the gateway key and model", async () => {
    const { post } = await startApi({ LLM_BASE_URL: gatewayUrl, LLM_API_KEY: "gw-test-key" });
    const body = copilotAnswerSchema.parse(
      await (await post("/api/copilot/ask", { question: "premature withdrawal penalty" })).json(),
    );
    expect(body.answer).toBe("Interest is paid minus a 1.0% penalty [1].");
    expect(lastRequest.url).toBe("/v1/messages");
    expect(lastRequest.apiKey).toBe("gw-test-key");
    expect(lastRequest.body?.model).toBe("genailab-maas-sonnet-4.6");
    expect(lastRequest.body?.system).toMatch(/Fixed-Deposit maturity/);
    expect(lastRequest.body?.messages[0]?.content).toMatch(
      /^Context:\n\[1\] \(premature_withdrawal_and_closure\.md\)/,
    );
  });
});
