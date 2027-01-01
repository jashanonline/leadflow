// Creates a team login, or changes its password. Asks questions, or reads
// ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD from the environment.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { prisma } from "../lib/prisma";
import { fieldErrors, newUserSchema } from "../lib/validation";

async function ask() {
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const prompt = createInterface({ input: process.stdin, output, terminal: true });
  try {
    const name = await prompt.question("Name: ");
    const email = await prompt.question("Email: ");
    process.stdout.write("Password (at least 12 characters, not shown): ");
    hidden = true;
    const password = await prompt.question("");
    process.stdout.write("\nPassword again: ");
    const again = await prompt.question("");
    process.stdout.write("\n");
    if (password !== again) throw new Error("The passwords are not the same.");
    return { name, email, password };
  } finally {
    prompt.close();
  }
}

async function main() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  const given = ADMIN_NAME && ADMIN_EMAIL && ADMIN_PASSWORD;
  if (!given && !process.stdin.isTTY) throw new Error("Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD, or run this in a terminal.");
  const parsed = newUserSchema.safeParse(given ? { name: ADMIN_NAME, email: ADMIN_EMAIL, password: ADMIN_PASSWORD } : await ask());
  if (!parsed.success) throw new Error(Object.values(fieldErrors(parsed.error)).join("\n"));

  const { name, email, password } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await prisma.user.findUnique({ where: { email } });
  await prisma.user.upsert({
    where: { email },
    create: { name, email, passwordHash, role: "ADMIN" },
    update: { name, passwordHash, role: "ADMIN", sessionVersion: { increment: 1 } },
  });
  console.log(existing ? `Changed the password for ${email}. Older sessions are logged out.` : `Created a team login for ${email}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
