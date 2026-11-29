import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const ankiTests = "packages/**/*.anki.test.ts";
const universalTests = "packages/sdk/test/**/*.universal.test.ts";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          include: ["packages/**/*.test.ts"],
          exclude: [ankiTests, "**/node_modules/**"],
          typecheck: { enabled: true, include: ["packages/**/*.test-d.ts"] },
        },
      },
      {
        test: {
          name: "browser",
          include: [universalTests],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
      {
        test: {
          name: "anki",
          include: [ankiTests],
          testTimeout: 120_000,
        },
      },
    ],
  },
});
