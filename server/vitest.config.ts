import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    // Valid, test-only values so importing config never exits the process. Not real secrets.
    env: {
      NODE_ENV: "test",
      CLIENT_ORIGIN: "http://localhost:5173",
      JWT_ACCESS_SECRET: "test-only-access-0123456789abcdefghijklmnop",
      JWT_REFRESH_SECRET: "test-only-refresh-0123456789abcdefghijklmno",
      DATABASE_PATH: ":memory:",
    },
  },
});
