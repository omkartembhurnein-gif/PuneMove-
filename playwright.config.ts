import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local", quiet: true });
loadEnv({ path: ".env", quiet: true });

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  outputDir: "/tmp/punemove-browser-results",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000",
    ...devices["Desktop Chrome"],
    // The regression gateway uses a fresh, self-signed local test certificate.
    ignoreHTTPSErrors: true,
    launchOptions: {
      // Playwright disables ThirdPartyStoragePartitioning by default. Override
      // that list so iframe auth is tested with real browser partitioning.
      args: ["--no-sandbox", "--test-third-party-cookie-phaseout", "--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable"],
    },
    trace: "retain-on-failure",
  },
});
