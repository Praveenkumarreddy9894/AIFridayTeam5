import { z } from "zod";
import { PASSWORD_MAX_LENGTH } from "./password";

/**
 * Login input, validated identically on client and server.
 * No minimum-length rule on the password here: login must not reveal the password policy
 * or behave differently for older accounts; the server simply checks the hash.
 */
export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your username").max(254, "Username is too long"),
  password: z
    .string()
    .min(1, "Enter your password")
    .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`),
  remember: z.boolean(),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const roleSchema = z.enum(["user", "admin"]);
export type Role = z.infer<typeof roleSchema>;

/** The only user shape the API ever returns to the client. */
export const authUserSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
});

export type AuthUser = z.infer<typeof authUserSchema>;
