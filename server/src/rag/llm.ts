// Claude answer generation. Uses the internal GenAI lab gateway (Anthropic-compatible
// /v1/messages) when LLM_BASE_URL + LLM_API_KEY are set, otherwise the Anthropic API directly.
import Anthropic from "@anthropic-ai/sdk";
import type { Hit } from "./types";

export type LlmSettings = {
  baseURL?: string;
  apiKey?: string;
  model: string;
};

export const SYSTEM_PROMPT =
  "You are an assistant for bank staff handling Fixed-Deposit maturity servicing " +
  "and mutual fund questions (fund details, portfolios and holdings). " +
  "Answer only from the numbered context. Cite sources like [1]. " +
  "If the context does not contain the answer, say you don't know. " +
  "Copy every date, rate and figure exactly as written in the context; never round, convert or infer a date. " +
  "When showing rates over time, group consecutive effective dates that have the same rate and write each group as " +
  "'<rate>: effective <first date> (unchanged through <last date>)', using only dates printed in the context. " +
  "Reply in plain text (no Markdown headings, bold or tables); short numbered lists are fine.";

export class LlmError extends Error {
  constructor(
    message: string,
    readonly kind: "auth" | "rate-limit" | "unavailable" | "refusal",
  ) {
    super(message);
    this.name = "LlmError";
  }
}

export type Answerer = {
  readonly label: string;
  answer(question: string, hits: Hit[]): Promise<string>;
};

export function buildContext(hits: Hit[]): string {
  return hits.map((h, i) => `[${i + 1}] (${h.source})\n${h.text}`).join("\n\n");
}

export function createAnswerer(s: LlmSettings): Answerer {
  const client = new Anthropic({
    apiKey: s.apiKey,
    ...(s.baseURL ? { baseURL: s.baseURL } : {}),
    maxRetries: 2,
    timeout: 60_000,
  });
  const via = s.baseURL ? new URL(s.baseURL).host : "api.anthropic.com";

  return {
    label: `${s.model} via ${via}`,
    async answer(question, hits) {
      let resp: Anthropic.Message;
      try {
        resp = await client.messages.create({
          model: s.model,
          max_tokens: 4000,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: `Context:\n${buildContext(hits)}\n\nQuestion: ${question}` }],
        });
      } catch (err) {
        if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
          throw new LlmError("LLM API key missing or invalid.", "auth");
        }
        if (err instanceof Anthropic.RateLimitError)
          throw new LlmError("LLM rate limit reached.", "rate-limit");
        if (err instanceof Anthropic.APIError)
          throw new LlmError(`LLM request failed (${err.status ?? "network"}).`, "unavailable");
        throw err;
      }
      if (resp.stop_reason === "refusal")
        throw new LlmError("The model declined to answer this request.", "refusal");
      return resp.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("")
        .trim();
    },
  };
}
