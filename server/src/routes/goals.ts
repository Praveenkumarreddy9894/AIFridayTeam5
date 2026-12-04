import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { authUserSchema, goalChangeBodySchema, prepCompleteBodySchema, type Role } from "@app/shared";
import { requireClientOrigin } from "../auth/requireClientOrigin";
import { GoalServiceError, type GoalService } from "../goals/goalService";

const idParam = z.object({ id: z.string().min(1).max(64) });

/** Deny-by-default role check; the user was put on res.locals by requireUser. */
export function requireRole(role: Role, message: string) {
  return (_req: Request, res: Response, next: NextFunction) => {
    if (authUserSchema.parse(res.locals.user).role !== role) {
      res.status(403).json({ error: message });
      return;
    }
    next();
  };
}

export const currentUserId = (res: Response) => authUserSchema.parse(res.locals.user).id;

/** Sends a GoalServiceError as its status; anything else goes to the app's error handler. */
export function sendServiceError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof GoalServiceError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  next(err);
}

/**
 * /api/goals — the signed-in customer's goals, change requests and meeting prep. Mounted behind
 * requireUser. Customers only; ownership is implicit (the user id comes from the session).
 */
export function goalsRouter(service: GoalService, clientOrigin: string): Router {
  const router = Router();
  router.use(requireRole("customer", "Only customers have goals."));
  router.use(requireClientOrigin(clientOrigin));
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.get("/", (_req, res, next) => {
    try {
      res.json(service.overview(currentUserId(res)));
    } catch (err) {
      sendServiceError(err, res, next);
    }
  });

  router.post("/changes", (req, res, next) => {
    const parsed = goalChangeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid goal." });
      return;
    }
    try {
      res.status(201).json(service.submitChange(currentUserId(res), parsed.data));
    } catch (err) {
      sendServiceError(err, res, next);
    }
  });

  router.delete("/changes/:id", (req, res, next) => {
    const params = idParam.safeParse(req.params);
    if (!params.success) {
      res.status(404).json({ error: "Change not found." });
      return;
    }
    try {
      service.withdrawChange(currentUserId(res), params.data.id);
      res.status(204).end();
    } catch (err) {
      sendServiceError(err, res, next);
    }
  });

  router.post("/prep/start", (_req, res, next) => {
    try {
      res.json(service.startPrep(currentUserId(res)));
    } catch (err) {
      sendServiceError(err, res, next);
    }
  });

  router.post("/prep/complete", (req, res, next) => {
    const parsed = prepCompleteBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid questions." });
      return;
    }
    try {
      res.json(service.completePrep(currentUserId(res), parsed.data.questions));
    } catch (err) {
      sendServiceError(err, res, next);
    }
  });

  return router;
}
