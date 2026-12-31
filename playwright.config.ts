import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";

// Made once for each run and passed on to the test processes. Nothing is written down.
process.env.E2E_PASSWORD ??= randomBytes(16).toString("hex");

const PORT = 3100;
const env = {
  DATABASE_URL: "file:./.tmp/e2e/e2e.db",
  NEXTAUTH_URL: `http://localhost:${PORT}`,
  NEXTAUTH_SECRET: randomBytes(32).toString("hex"),
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: "1126",
  ALLOW_EXTERNAL_SMTP: "false",
  MAILPIT_SMTP_PORT: "1126",
  MAILPIT_WEB_PORT: "8126",
  ADMIN_NAME: "Demo Team",
  ADMIN_EMAIL: "team@example.test",
  ADMIN_PASSWORD: process.env.E2E_PASSWORD,
};
process.env.DATABASE_URL = env.DATABASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: ".tmp/playwright",
  workers: 1,
  timeout: 45_000,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: env.NEXTAUTH_URL, trace: "retain-on-failure" },
  webServer: [
    { command: "node scripts/mailpit.mjs", url: "http://127.0.0.1:8126/api/v1/info", env, timeout: 120_000 },
    { command: `node tests/e2e/prepare.mjs && npx next start -H localhost -p ${PORT}`, url: env.NEXTAUTH_URL, env, timeout: 60_000 },
  ],
});
