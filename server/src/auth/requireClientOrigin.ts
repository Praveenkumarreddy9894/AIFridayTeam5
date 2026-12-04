import type { NextFunction, Request, Response } from "express";

/**
 * Cross-site request guard for state-changing requests: browsers always send Origin on POST/DELETE,
 * so anything not from the web client's exact origin is refused. Safe methods pass through.
 */
export function requireClientOrigin(clientOrigin: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD" && req.get("origin") !== clientOrigin) {
      res.status(403).json({ error: "Request origin not allowed." });
      return;
    }
    next();
  };
}
