import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@verityjs/signals": r("../signals/src/index.ts"),
      "@verityjs/assessment": r("../assessment/src/index.ts"),
      "@verityjs/transport": r("../transport/src/index.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
