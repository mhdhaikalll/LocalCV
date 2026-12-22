import { defineConfig } from "@playwright/test";

const PORT = 3210;
/** Point at a server that is already running to skip the build. */
const running = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  use: {
    baseURL: running ?? `http://localhost:${PORT}`,
    // The installed Chrome, so there is no browser to download. PDFs are made
    // by Chrome itself, which is what people use.
    channel: "chrome",
  },
  webServer: running
    ? undefined
    : {
        command: `npm run build && npx next start -p ${PORT}`,
        url: `http://localhost:${PORT}/studio`,
        timeout: 240_000,
        reuseExistingServer: true,
      },
});
