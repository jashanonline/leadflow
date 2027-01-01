// A new database with made-up leads and one team login, only for these tests.
import { execSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";

const folder = process.env.E2E_FOLDER ?? ".tmp/e2e";
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });
for (const command of ["npx prisma migrate deploy", "npx prisma db seed", "npx tsx scripts/create-admin.ts"]) execSync(command, { stdio: "pipe" });
