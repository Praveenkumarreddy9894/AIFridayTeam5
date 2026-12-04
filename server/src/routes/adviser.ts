import { Router } from "express";
import { z } from "zod";
import { decisionBodySchema } from "@app/shared";
import { requireClientOrigin } from "../auth/requireClientOrigin";
import type { GoalService } from "../goals/goalService";
import { currentUserId, requireRole, sendServiceError } from "./goals";

const idParam = z.object({ id: z.string().min(1).max(64) });

/**
 * /api/adviser — bankers only: clients' meeting prep status and the goal changes waiting for
 * validation. Only an adviser's decision changes a client's goal record (component 04).
 */
export function adviserRouter(service: GoalService, clientOrigin: string): Router {
  const router = Router();
  router.use(requireRole("banker", "Only advisers can see this."));
  router.use(requireClientOrigin(clientOrigin));
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.get("/queue", (_req, res, next) => {
    try {
      res.json(service.adviserQueue());
    } catch (err) {
      sendServiceError(err, res, next);
    }
  });

  router.post("/changes/:id/decision", (req, res, next) => {
    const params = idParam.safeParse(req.params);
    const body = decisionBodySchema.safeParse(req.body);
    if (!params.success) {
      res.status(404).json({ error: "Change not found." });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.issues[0]?.message ?? "Invalid decision." });
      return;
    }
    try {
      res.json(service.decide(currentUserId(res), params.data.id, body.data.decision, body.data.note));
    } catch (err) {
      sendServiceError(err, res, next);
    }
  });

  return router;
}
