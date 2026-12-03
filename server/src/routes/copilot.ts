import { Router, type Request, type Response } from "express";
import { copilotAskSchema } from "@app/shared";
import { LlmError } from "../rag/llm";
import { RagNotReadyError, type RagService } from "../rag/service";

const INDEXING_RETRY_AFTER_SECONDS = 5;

function sendNotReady(res: Response, err: RagNotReadyError) {
  if (err.status.state === "indexing") {
    res
      .status(503)
      .set("Retry-After", String(INDEXING_RETRY_AFTER_SECONDS))
      .json({ error: "The knowledge base is still being indexed. Try again in a few seconds." });
  } else {
    res.status(503).json({ error: "The knowledge base failed to load. Check the server logs." });
  }
}

const LLM_ERROR_MESSAGES: Record<LlmError["kind"], [number, string]> = {
  auth: [502, "The AI service rejected the server's API key. Ask an administrator to check server/.env."],
  "rate-limit": [503, "The AI service is busy right now. Please try again shortly."],
  unavailable: [502, "The AI service could not be reached. Please try again."],
  refusal: [422, "The model declined to answer this request."],
};

/** /api/copilot/* — the FD maturity knowledge-base assistant (RAG). */
export function copilotRouter(rag: RagService, { exposeSearch }: { exposeSearch: boolean }): Router {
  const router = Router();

  router.get("/status", (_req, res) => {
    res.json(rag.status());
  });

  router.post("/ask", async (req: Request, res: Response) => {
    const parsed = copilotAskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
      return;
    }
    try {
      res.json(await rag.ask(parsed.data.question));
    } catch (err) {
      if (err instanceof RagNotReadyError) return sendNotReady(res, err);
      if (err instanceof LlmError) {
        const [status, error] = LLM_ERROR_MESSAGES[err.kind];
        if (err.kind === "rate-limit") res.set("Retry-After", "10");
        res.status(status).json({ error });
        return;
      }
      throw err;
    }
  });

  // Retrieval only, no LLM call: handy for debugging search. Not exposed in production.
  if (exposeSearch) {
    router.post("/search", async (req: Request, res: Response) => {
      const parsed = copilotAskSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
        return;
      }
      try {
        const hits = await rag.search(parsed.data.question);
        res.json(hits.map(({ source, score, text }) => ({ source, score: Number(score.toFixed(3)), text })));
      } catch (err) {
        if (err instanceof RagNotReadyError) return sendNotReady(res, err);
        throw err;
      }
    });
  }

  return router;
}
