import { describe, expect, it } from "vitest";
import { ConfigError, parseConfig } from "../src/config";

const valid = {
  CLIENT_ORIGIN: "http://localhost:5173/",
  JWT_ACCESS_SECRET: "a3F9xQ2LmZ8pV7rT1wK6yB4nH0cJ5sD2",
  JWT_REFRESH_SECRET: "Zq8Lm3Xp7Vt2Rw9Ky4Bn6Hj1Cs5Df0Ga",
};

function issuesFor(env: Record<string, string>): string[] {
  try {
    parseConfig(env);
  } catch (err) {
    if (err instanceof ConfigError) return err.issues;
    throw err;
  }
  return [];
}

describe("parseConfig", () => {
  it("accepts a valid env and applies defaults", () => {
    const cfg = parseConfig(valid);
    expect(cfg.PORT).toBe(4000);
    expect(cfg.CLIENT_ORIGIN).toBe("http://localhost:5173");
    expect(cfg.HIBP_CHECK).toBe(false);
    expect(cfg.ANTHROPIC_API_KEY).toBeUndefined();
    expect(cfg.KNOWLEDGE_DIR).toBe("./knowledge");
    expect(cfg.RAG_RETRIEVER).toBe("auto");
  });

  it("fails when secrets are missing", () => {
    const issues = issuesFor({ CLIENT_ORIGIN: valid.CLIENT_ORIGIN });
    expect(issues.join()).toMatch(/JWT_ACCESS_SECRET/);
    expect(issues.join()).toMatch(/JWT_REFRESH_SECRET/);
  });

  it("rejects short, placeholder and identical secrets", () => {
    expect(issuesFor({ ...valid, JWT_ACCESS_SECRET: "short" }).join()).toMatch(/at least 32/);
    expect(
      issuesFor({ ...valid, JWT_ACCESS_SECRET: "change-me-change-me-change-me-change-me" }).join(),
    ).toMatch(/placeholder/);
    expect(issuesFor({ ...valid, JWT_REFRESH_SECRET: valid.JWT_ACCESS_SECRET }).join()).toMatch(
      /must differ/,
    );
  });

  it("requires https CLIENT_ORIGIN in production", () => {
    expect(issuesFor({ ...valid, NODE_ENV: "production" }).join()).toMatch(/https/);
  });

  it("rejects demo passwords shorter than the policy", () => {
    expect(issuesFor({ ...valid, DEMO_BANKER_PASSWORD: "short" }).join()).toMatch(/DEMO_BANKER_PASSWORD/);
  });

  it("never echoes secret values in error messages", () => {
    const leaked = "change-me-0123456789-abcdefghijklmnop";
    const msg = issuesFor({ ...valid, JWT_ACCESS_SECRET: leaked }).join();
    expect(msg).not.toContain(leaked);
  });
});
