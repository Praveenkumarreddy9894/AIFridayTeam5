import { existsSync } from "node:fs";
import { z } from "zod";
import { PASSWORD_MIN_LENGTH } from "@app/shared";
import { ragEnvShape } from "./rag/config";

const WEAK_SECRET = /change.?me|secret|password|example|placeholder|^(.)\1+$/i;

const secret = (name: string) =>
  z
    .string({ error: `${name} is required` })
    .min(32, `${name} must be at least 32 characters`)
    .refine((v) => !WEAK_SECRET.test(v), `${name} looks like a placeholder; generate a random value`);

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v : undefined));

const demoPassword = optionalString.refine(
  (v) => v === undefined || v.length >= PASSWORD_MIN_LENGTH,
  `must be at least ${PASSWORD_MIN_LENGTH} characters`,
);

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CLIENT_ORIGIN: z
      .string({ error: "CLIENT_ORIGIN is required" })
      .pipe(z.url({ protocol: /^https?$/ }))
      .transform((v) => new URL(v).origin),
    JWT_ACCESS_SECRET: secret("JWT_ACCESS_SECRET"),
    JWT_REFRESH_SECRET: secret("JWT_REFRESH_SECRET"),
    JWT_ISSUER: z.string().min(1).default("aifriday-team5"),
    JWT_AUDIENCE: z.string().min(1).default("aifriday-team5-web"),
    DATABASE_PATH: z.string().min(1).default("./data/app.db"),
    HIBP_CHECK: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    // FD knowledge-base Copilot: LLM, vector store, knowledge folder (see rag/config.ts).
    ...ragEnvShape,
    DEMO_CUSTOMER_PASSWORD: demoPassword,
    DEMO_BANKER_PASSWORD: demoPassword,
  })
  .superRefine((env, ctx) => {
    if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["JWT_REFRESH_SECRET"],
        message: "must differ from JWT_ACCESS_SECRET",
      });
    }
    if (env.NODE_ENV === "production" && !env.CLIENT_ORIGIN.startsWith("https://")) {
      ctx.addIssue({
        code: "custom",
        path: ["CLIENT_ORIGIN"],
        message: "must use https in production",
      });
    }
  });

export type Config = z.infer<typeof envSchema>;

export class ConfigError extends Error {
  constructor(readonly issues: string[]) {
    super(`Invalid server configuration:\n  - ${issues.join("\n  - ")}`);
    this.name = "ConfigError";
  }
}

/** Pure: validates an env object. Error messages name the variable but never echo its value. */
export function parseConfig(env: NodeJS.ProcessEnv): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(
      result.error.issues.map((i) => {
        const key = i.path.join(".");
        return i.message.startsWith(key) ? i.message : `${key}: ${i.message}`;
      }),
    );
  }
  return Object.freeze(result.data);
}

/** Loads server/.env (if present) and validates. Exits the process on invalid config: fail fast. */
function loadConfig(): Config {
  if (process.env.NODE_ENV !== "test" && existsSync(".env")) process.loadEnvFile(".env");
  try {
    return parseConfig(process.env);
  } catch (err) {
    if (err instanceof ConfigError) {
      process.stderr.write(`${err.message}\nSee server/.env.example.\n`);
      process.exit(1);
    }
    throw err;
  }
}

export const config: Config = loadConfig();
