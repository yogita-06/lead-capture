import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npx next start -p 3000",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
    timeout: 60_000,
    env: {
      ...(process.platform === "win32"
        ? {
            NEXT_TEST_WASM_DIR: path.join(
              process.cwd(),
              "node_modules",
              "@next",
              "swc-wasm-nodejs"
            ),
          }
        : {}),
      ALLOW_LOCAL_PGLITE: "true",
      AUTH_SECRET: "e2e-local-only-test-secret-minimum-32-chars",
    },
  },
});
