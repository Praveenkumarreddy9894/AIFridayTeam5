import type { NextFunction, Request, Response } from "express";
import type { AuthUser } from "@app/shared";
import { readCookie, type SessionSigner } from "./session";
import type { UserStore } from "./userStore";

/** `__Host-` pins the cookie to this host and path `/`, but browsers only accept it over https. */
export const sessionCookieName = (secure: boolean) => (secure ? "__Host-session" : "session");

export type SessionDeps = { users: UserStore; sessions: SessionSigner; secureCookies: boolean };

/** Resolves the signed-in user from the session cookie, or undefined. */
export async function currentUser(
  req: Request,
  { users, sessions, secureCookies }: SessionDeps,
): Promise<AuthUser | undefined> {
  const token = readCookie(req.headers.cookie, sessionCookieName(secureCookies));
  const userId = token ? await sessions.verify(token) : undefined;
  return userId ? users.findById(userId) : undefined;
}

/** Deny-by-default guard: 401 unless a valid session exists. The user is left on res.locals.user. */
export function requireUser(deps: SessionDeps) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = await currentUser(req, deps);
    if (!user) {
      res.status(401).json({ error: "Not signed in." });
      return;
    }
    res.locals.user = user;
    next();
  };
}
