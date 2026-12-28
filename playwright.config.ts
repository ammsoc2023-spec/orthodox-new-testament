import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/ui",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: "http://127.0.0.1:4173",
    colorScheme: "light",
    launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] },
  },
});
