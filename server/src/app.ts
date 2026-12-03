import express, { type Express } from "express";

/**
 * Builds the Express app without listening, so tests can drive it with supertest.
 * Security middleware (helmet, CORS, CSRF, rate limits) and routes are added in step 3.
 */
export function createApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", false);
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  return app;
}
