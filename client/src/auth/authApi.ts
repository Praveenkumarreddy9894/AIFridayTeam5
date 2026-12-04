import { authUserSchema, type AuthUser, type LoginInput } from "@app/shared";
import { ApiError, apiRequest } from "@/lib/apiClient";

/** POST /api/auth/login → the signed-in user. Session lives in an HttpOnly cookie set by the server. */
export async function login(input: LoginInput): Promise<AuthUser> {
  const data = await apiRequest("/api/auth/login", { method: "POST", body: input });
  // Never trust the response shape blindly.
  return authUserSchema.parse(data);
}

/** GET /api/auth/me → the signed-in user, or null when there is no valid session. */
export async function fetchCurrentUser(signal?: AbortSignal): Promise<AuthUser | null> {
  try {
    return authUserSchema.parse(await apiRequest("/api/auth/me", { signal }));
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

/** POST /api/auth/logout → clears the session cookie. */
export async function logout(): Promise<void> {
  await apiRequest("/api/auth/logout", { method: "POST" });
}
