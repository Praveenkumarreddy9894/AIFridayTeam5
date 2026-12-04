import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { requireUser } from "./auth/requireUser";
import type { GoalService } from "./goals/goalService";
import type { PortfolioStore } from "./portfolio/portfolioStore";
import type { RagService } from "./rag/service";
import { adviserRouter } from "./routes/adviser";
import { authRouter, type AuthDeps } from "./routes/auth";
import { copilotRouter } from "./routes/copilot";
import { goalsRouter } from "./routes/goals";
import { portfolioRouter } from "./routes/portfolio";

export type AppDeps = {
  rag: RagService;
  auth: AuthDeps;
  portfolio: PortfolioStore;
  goals: GoalService;
  /** Expose POST /api/copilot/search (retrieval debugging). Off in production. */
  exposeSearch?: boolean;
  log?: (message: string) => void;
};

/**
 * Builds the Express app without listening, so tests can drive it directly.
 * Still to come: helmet, CORS, the CSRF header and token refresh.
 */
export function createApp({
  rag,
  auth,
  portfolio,
  goals,
  exposeSearch = false,
  log = () => {},
}: AppDeps): Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", false);
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRouter(auth));
  app.use("/api/copilot", requireUser(auth), copilotRouter(rag, { exposeSearch }));
  app.use("/api/portfolio", requireUser(auth), portfolioRouter(portfolio));
  app.use("/api/goals", requireUser(auth), goalsRouter(goals, auth.clientOrigin));
  app.use("/api/adviser", requireUser(auth), adviserRouter(goals, auth.clientOrigin));

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  // Last-resort error handler: log the details server-side, never leak them to the client.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number } | null)?.status;
    if (status === 400 || status === 413) {
      res.status(status).json({ error: status === 413 ? "Request too large" : "Malformed request" });
      return;
    }
    log(`Unhandled error: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
    res.status(500).json({ error: "Something went wrong on the server." });
  });

  return app;
}
