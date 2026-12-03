/**
 * Single fetch wrapper for the API. Cookies only (credentials: "include"); never touches web storage.
 * Step 4 extends this with the CSRF header and a one-shot /refresh retry on 401.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** Seconds from the Retry-After header (lockout / rate limit), when the server sends one. */
    readonly retryAfterSeconds?: number,
    /** Safe, user-facing message from the server's `{ error }` body, when it sends one. */
    readonly serverMessage?: string,
  ) {
    super(`Request failed with status ${status}`);
    this.name = "ApiError";
  }
}

/** status 0 = the request never got a response (offline, server down, CORS). */
export const NETWORK_ERROR_STATUS = 0;

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds) : undefined;
}

async function readErrorMessage(res: Response): Promise<string | undefined> {
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object" && "error" in body && typeof body.error === "string")
      return body.error;
  } catch {
    // Not JSON: no message.
  }
  return undefined;
}

export async function apiRequest(
  path: string,
  { method = "GET", body, signal }: RequestOptions = {},
): Promise<unknown> {
  if (!path.startsWith("/api/")) throw new Error("apiRequest only calls same-origin /api/ paths");

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      signal,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(NETWORK_ERROR_STATUS);
  }

  if (!res.ok) {
    throw new ApiError(
      res.status,
      parseRetryAfter(res.headers.get("Retry-After")),
      await readErrorMessage(res),
    );
  }
  if (res.status === 204) return undefined;
  return res.json();
}
