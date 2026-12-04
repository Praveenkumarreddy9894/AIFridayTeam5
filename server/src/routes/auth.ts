import { Router, type NextFunction, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { loginSchema } from "@app/shared";
import type { LoginLimiter } from "../auth/loginLimiter";
import { currentUser, sessionCookieName } from "../auth/requireUser";
import { REMEMBER_TTL_SECONDS, SESSION_TTL_SECONDS, type SessionSigner } from "../auth/session";
import { BCRYPT_COST, type UserStore } from "../auth/userStore";

export type AuthDeps = {
  users: UserStore;
  sessions: SessionSigner;
  limiter: LoginLimiter;
  /** Exact origin of the web client; state-changing requests from anywhere else are refused. */
  clientOrigin: string;
  /** Secure cookies (https only). On in production. */
  secureCookies: boolean;
};

const INVALID_CREDENTIALS = "Incorrect username or password.";

/** /api/auth/* — sign in, current user, sign out. The session is an HttpOnly cookie only. */
export function authRouter({ users, sessions, limiter, clientOrigin, secureCookies }: AuthDeps): Router {
  const router = Router();
  const cookieName = sessionCookieName(secureCookies);
  // Compared against when the username is unknown, so both paths take the same time.
  const dummyHash = bcrypt.hashSync(crypto.randomUUID(), BCRYPT_COST);

  // Identity responses must never be cached by the browser or a proxy.
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  /** Login-CSRF and cross-site POST guard: the browser always sends Origin on POST. */
  const requireClientOrigin = (req: Request, res: Response, next: NextFunction) => {
    if (req.get("origin") !== clientOrigin) {
      res.status(403).json({ error: "Request origin not allowed." });
      return;
    }
    next();
  };

  router.post("/login", requireClientOrigin, async (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: INVALID_CREDENTIALS });
      return;
    }
    const { portal, identifier, password, remember } = parsed.data;

    const limitKey = `${req.ip ?? "unknown"}|${identifier.toLowerCase()}`;
    const wait = limiter.retryAfterSeconds(limitKey);
    if (wait !== undefined) {
      res.status(429).set("Retry-After", String(wait)).json({ error: "Too many attempts." });
      return;
    }

    const stored = users.findByIdentifier(identifier);
    const matches = await bcrypt.compare(password, stored?.passwordHash ?? dummyHash);
    // Signing in on the wrong tab (customer vs banker) fails exactly like a wrong password,
    // so the response never reveals which kind of account a username belongs to.
    if (!stored || !matches || stored.user.role !== portal) {
      limiter.recordFailure(limitKey);
      res.status(401).json({ error: INVALID_CREDENTIALS });
      return;
    }

    limiter.reset(limitKey);
    const ttl = remember ? REMEMBER_TTL_SECONDS : SESSION_TTL_SECONDS;
    res.cookie(cookieName, await sessions.sign(stored.user.id, ttl), {
      httpOnly: true,
      secure: secureCookies,
      sameSite: "strict",
      path: "/",
      // Without "remember", a browser-session cookie (the token itself still expires).
      ...(remember ? { maxAge: ttl * 1000 } : {}),
    });
    res.json(stored.user);
  });

  router.get("/me", async (req: Request, res: Response) => {
    const user = await currentUser(req, { users, sessions, secureCookies });
    if (!user) {
      res.status(401).json({ error: "Not signed in." });
      return;
    }
    res.json(user);
  });

  router.post("/logout", requireClientOrigin, (_req: Request, res: Response) => {
    res.clearCookie(cookieName, { httpOnly: true, secure: secureCookies, sameSite: "strict", path: "/" });
    res.status(204).end();
  });

  return router;
}
