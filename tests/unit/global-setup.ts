import { execSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";

/** Runs the real migrations once. Every test file then works on its own copy. */
export default function setup() {
  rmSync(".tmp/unit", { recursive: true, force: true });
  mkdirSync(".tmp/unit", { recursive: true });
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: "file:./.tmp/unit/empty.db" }, stdio: "pipe" });
}
