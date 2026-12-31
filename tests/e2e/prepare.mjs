// A new database with made-up leads and one team login, only for these tests.
import { execSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";

rmSync(".tmp/e2e", { recursive: true, force: true });
mkdirSync(".tmp/e2e", { recursive: true });
for (const command of ["npx prisma migrate deploy", "npx prisma db seed", "npx tsx scripts/create-admin.ts"]) execSync(command, { stdio: "pipe" });
