import { z } from "zod";
import { PASSWORD_MAX_LENGTH } from "./password";

/** Who is signing in: a bank customer or bank staff. Also the user's role. */
export const roleSchema = z.enum(["customer", "banker"]);
export type Role = z.infer<typeof roleSchema>;

export const ROLE_LABELS: Record<Role, string> = { customer: "Customer", banker: "Banker" };

/**
 * Login input, validated identically on client and server.
 * No minimum-length rule on the password here: login must not reveal the password policy
 * or behave differently for older accounts; the server simply checks the hash.
 */
export const loginSchema = z.object({
  /** The login tab the user chose; must match the account's role. */
  portal: roleSchema,
  identifier: z.string().trim().min(1, "Enter your username").max(254, "Username is too long"),
  password: z
    .string()
    .min(1, "Enter your password")
    .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`),
  remember: z.boolean(),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** The only user shape the API ever returns to the client. */
export const authUserSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
});

export type AuthUser = z.infer<typeof authUserSchema>;
