import { defineConfig } from "@playwright/test";
// Playwright's own headless Chromium, with the graphics chip on so the clay globe is what gets tested, and no sound.
// e2e/drawn.spec.ts tests the same page on a computer with no graphics chip.
// BASE_URL points the same tests at a preview link.
export default defineConfig({
  testDir: "e2e", timeout: 90_000, workers: 1, retries: 0, reporter: "list",
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3160", launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] } },
  webServer: process.env.BASE_URL ? undefined : { command: "npm start", port: 3160, reuseExistingServer: false },
  projects: [
    { name: "phone", use: { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } },
    { name: "laptop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "wide", use: { viewport: { width: 1920, height: 1080 } } },
  ],
});
