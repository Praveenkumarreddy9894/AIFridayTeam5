import { authUserSchema, type AuthUser, type LoginInput } from "@app/shared";
import { apiRequest } from "@/lib/apiClient";

/** POST /api/auth/login → the signed-in user. Session lives in HttpOnly cookies set by the server. */
export async function login(input: LoginInput): Promise<AuthUser> {
  const data = await apiRequest("/api/auth/login", { method: "POST", body: input });
  // Never trust the response shape blindly.
  return authUserSchema.parse(data);
}
