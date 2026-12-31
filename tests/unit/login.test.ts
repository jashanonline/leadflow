import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it } from "vitest";
import { checkLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const email = "team@example.test";
const password = "correct horse battery";

describe("team login", () => {
  beforeEach(async () => {
    await prisma.user.create({ data: { name: "Team Member", email, passwordHash: await bcrypt.hash(password, 4) } });
  });

  it("accepts the right password and never returns the hash", async () => {
    const user = await checkLogin({ email: " TEAM@example.test ", password }, "1.1.1.1");
    expect(user).toMatchObject({ email, name: "Team Member" });
    expect(user).not.toHaveProperty("passwordHash");
  });

  it("gives the same answer for a wrong password, an unknown email and missing fields", async () => {
    expect(await checkLogin({ email, password: "wrong" }, "1.1.1.1")).toBeNull();
    expect(await checkLogin({ email: "nobody@example.test", password }, "1.1.1.1")).toBeNull();
    expect(await checkLogin({}, "1.1.1.1")).toBeNull();
  });

  it("blocks an account after 10 wrong passwords, also for the right one", async () => {
    for (let i = 0; i < 10; i++) await checkLogin({ email, password: "wrong" }, `1.1.1.${i}`);
    await expect(checkLogin({ email, password }, "2.2.2.2")).rejects.toThrow("TOO_MANY_TRIES");
  });

  it("starts counting again after a successful login", async () => {
    for (let i = 0; i < 9; i++) await checkLogin({ email, password: "wrong" }, "1.1.1.1");
    expect(await checkLogin({ email, password }, "1.1.1.1")).not.toBeNull();
    expect(await checkLogin({ email, password: "wrong" }, "1.1.1.1")).toBeNull();
    expect(await checkLogin({ email, password }, "1.1.1.1")).not.toBeNull();
  });
});
