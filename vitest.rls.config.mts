import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

// RLS tests hit a running local Supabase, so they are kept out of `npm test`.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    include: ["tests/rls/**/*.test.ts"],
    environment: "node",
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
