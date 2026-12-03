import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/ingest.ts"],
  format: ["esm"],
  target: "node20",
  platform: "node",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  // shared/ is TypeScript source: bundle it in; keep real npm deps external.
  noExternal: ["@app/shared"],
});
