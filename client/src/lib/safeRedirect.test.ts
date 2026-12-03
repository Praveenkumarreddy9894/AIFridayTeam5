import { describe, expect, it } from "vitest";
import { DEFAULT_AFTER_LOGIN, safeRedirect } from "@/lib/safeRedirect";

describe("safeRedirect", () => {
  it.each(["/", "/profile", "/settings?tab=sessions", "/admin#audit"])("allows internal path %s", (p) => {
    expect(safeRedirect(p)).toBe(p);
  });

  it.each([
    null,
    undefined,
    "",
    "profile",
    "//evil.example",
    String.raw`/\evil.example`,
    "https://evil.example/",
    "javascript:alert(1)",
    "/%0d%0aLocation:x".replace("%0d%0a", "\r\n"),
    "/login",
    "/register?x=1",
  ])("rejects %s", (p) => {
    expect(safeRedirect(p)).toBe(DEFAULT_AFTER_LOGIN);
  });
});
