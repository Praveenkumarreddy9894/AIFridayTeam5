import { Router, type Request, type Response } from "express";
import { authUserSchema } from "@app/shared";
import type { PortfolioStore } from "../portfolio/portfolioStore";

/**
 * /api/portfolio — the signed-in customer's own holdings. Mounted behind requireUser.
 * Customers only: bankers get 403 (they have no personal portfolio here). Ownership is implicit:
 * the user id comes from the verified session, never from the request.
 */
export function portfolioRouter(store: PortfolioStore): Router {
  const router = Router();

  router.get("/", (_req: Request, res: Response) => {
    const user = authUserSchema.parse(res.locals.user);
    if (user.role !== "customer") {
      res.status(403).json({ error: "Only customers have a portfolio." });
      return;
    }
    res.set("Cache-Control", "no-store").json(store.forUser(user.id));
  });

  return router;
}
