// Prepares a fresh copy: settings, database and made-up leads. Safe to run again.
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const run = (command) => execSync(command, { stdio: "inherit" });

if (existsSync(".env")) {
  console.log("Keeping the existing .env file.");
} else {
  copyFileSync(".env.example", ".env");
  const text = readFileSync(".env", "utf8");
  writeFileSync(".env", text.replace("replace-with-a-long-random-value", randomBytes(32).toString("base64url")));
  console.log("Created .env with a new random secret.");
}

run("npx prisma generate");
run("npx prisma migrate deploy");
run("npx prisma db seed");

console.log('\nReady. Next: "npm run create-admin" to make a team login, then "npm run dev:all".');
