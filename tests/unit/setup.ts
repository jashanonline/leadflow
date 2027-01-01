import { randomUUID } from "node:crypto";
import { copyFileSync } from "node:fs";
import { afterAll, beforeEach, vi } from "vitest";

const file = `.tmp/unit/${randomUUID()}.db`;
copyFileSync(".tmp/unit/empty.db", file);
process.env.DATABASE_URL = `file:./${file}`;
process.env.NEXTAUTH_URL = "http://localhost:3000";
process.env.NEXTAUTH_SECRET = "only-for-the-automated-tests-0123456789";
process.env.REMINDER_TEST_MODE = "false";

// The session cookie is covered by the browser tests. Here a test chooses who is logged in.
const session = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("next-auth", async (original) => ({ ...(await original<object>()), getServerSession: async () => session.value }));
export const setSession = (value: unknown) => {
  session.value = value;
};

// Work that a route does after its answer. A test runs it with "finishWork".
const work = vi.hoisted(() => ({ list: [] as (() => unknown)[] }));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: (task: () => unknown) => work.list.push(task) }));
export const finishWork = () => Promise.all(work.list.splice(0).map((task) => task()));

const { prisma } = await import("@/lib/prisma");

beforeEach(async () => {
  setSession(null);
  work.list.length = 0;
  await prisma.lead.deleteMany();
  await prisma.user.deleteMany();
  await prisma.automation.deleteMany();
  await prisma.emailTemplate.deleteMany();
  await prisma.bookingSettings.deleteMany();
  await prisma.rateLimit.deleteMany();
});
afterAll(() => prisma.$disconnect());
