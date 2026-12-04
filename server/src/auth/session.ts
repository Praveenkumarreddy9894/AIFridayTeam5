import { SignJWT, jwtVerify } from "jose";

/** Session length: a browser-session cookie, or a persistent one when "Keep me signed in" is ticked. */
export const SESSION_TTL_SECONDS = 8 * 60 * 60;
export const REMEMBER_TTL_SECONDS = 7 * 24 * 60 * 60;

export type SessionSettings = {
  secret: string;
  issuer: string;
  audience: string;
};

export type SessionSigner = {
  sign(userId: string, ttlSeconds: number): Promise<string>;
  /** Returns the user id, or undefined for a missing, expired, tampered or foreign token. */
  verify(token: string): Promise<string | undefined>;
};

export function createSessionSigner({ secret, issuer, audience }: SessionSettings): SessionSigner {
  const key = new TextEncoder().encode(secret);
  return {
    sign(userId, ttlSeconds) {
      return new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(userId)
        .setIssuer(issuer)
        .setAudience(audience)
        .setIssuedAt()
        .setExpirationTime(`${ttlSeconds}s`)
        .sign(key);
    },
    async verify(token) {
      try {
        const { payload } = await jwtVerify(token, key, { issuer, audience, algorithms: ["HS256"] });
        return payload.sub;
      } catch {
        return undefined;
      }
    },
  };
}

/** Reads one cookie from a Cookie header without trusting the rest of it. */
export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq !== -1 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}
