import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";

// Made once for each run and passed on to the test processes. Nothing is written down.
process.env.E2E_PASSWORD ??= randomBytes(16).toString("hex");

// A second run can work next to the first one with E2E_RUN=1: other ports, database and inbox.
const run = Number(process.env.E2E_RUN ?? 0);
const PORT = 3100 + run;
const FOLDER = run ? `.tmp/e2e-${run}` : ".tmp/e2e";
process.env.E2E_FOLDER = FOLDER;
process.env.E2E_SMTP_PORT = String(1126 + run);
process.env.E2E_INBOX_PORT = String(8126 + run);
const env = {
  DATABASE_URL: `file:./${FOLDER}/e2e.db`,
  NEXTAUTH_URL: `http://localhost:${PORT}`,
  NEXTAUTH_SECRET: randomBytes(32).toString("hex"),
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: process.env.E2E_SMTP_PORT,
  ALLOW_EXTERNAL_SMTP: "false",
  MAILPIT_SMTP_PORT: process.env.E2E_SMTP_PORT,
  MAILPIT_WEB_PORT: process.env.E2E_INBOX_PORT,
  ADMIN_NAME: "Demo Team",
  ADMIN_EMAIL: "team@example.test",
  ADMIN_PASSWORD: process.env.E2E_PASSWORD,
};
process.env.DATABASE_URL = env.DATABASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: run ? `.tmp/playwright-${run}` : ".tmp/playwright",
  workers: 1,
  timeout: 45_000,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: env.NEXTAUTH_URL, trace: "retain-on-failure" },
  webServer: [
    { command: "node scripts/mailpit.mjs", url: `http://127.0.0.1:${env.MAILPIT_WEB_PORT}/api/v1/info`, env, timeout: 120_000 },
    { command: `node tests/e2e/prepare.mjs && npx next start -H localhost -p ${PORT}`, url: env.NEXTAUTH_URL, env, timeout: 60_000 },
  ],
});
