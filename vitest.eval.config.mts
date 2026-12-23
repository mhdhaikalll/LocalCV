import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

/** `npm run eval:ai`: real, paid requests to the provider in .env.local. */
export default defineConfig({
  test: {
    include: ["src/**/*.eval.ts"],
    env: loadEnv("development", process.cwd(), ["OPENAI_", "AI_"]),
    testTimeout: 15 * 60_000,
  },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
