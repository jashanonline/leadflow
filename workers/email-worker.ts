// Sends due emails once at the start and then every minute. "--once" stops after the first run.
import "dotenv/config";
import cron from "node-cron";
import { planAutomations } from "../lib/automations";
import { processDueJobs } from "../lib/email-jobs";
import { prisma } from "../lib/prisma";
import { reminderDelayMs } from "../lib/schedule";

const log = (text: string) => console.log(`${new Date().toISOString()} ${text}`);
let current: Promise<void> | null = null;

async function run() {
  try {
    await planAutomations();
    const { sent, skipped, retrying, failed } = await processDueJobs();
    if (sent + skipped + retrying + failed) log(`sent ${sent}, skipped ${skipped}, will retry ${retrying}, failed ${failed}`);
  } catch (error) {
    // Names and addresses stay out of the log.
    log(`This run stopped early (${error instanceof Error ? error.name : "unknown error"}). The next one continues.`);
    process.exitCode = 1;
  }
}

/** A slow run is never joined by a second one. */
const tick = () => (current ??= run().finally(() => (current = null)));

async function main() {
  // Lets the website read while the worker writes.
  await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL");
  if (process.argv.includes("--once")) {
    await tick();
    return prisma.$disconnect();
  }
  log(`Email worker started. Reminders are due ${reminderDelayMs() / 60_000} minutes after signup.`);
  const task = cron.schedule("* * * * *", () => void tick());
  const stop = async () => {
    await task.stop();
    await current;
    await prisma.$disconnect();
    log("Email worker stopped.");
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  await tick();
  process.exitCode = 0;
}

main().catch((error: unknown) => {
  console.error(`The email worker could not start. ${error instanceof Error ? error.message : ""}`);
  process.exit(1);
});
