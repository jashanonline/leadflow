import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/leads/route";
import { prisma } from "@/lib/prisma";
import { DAY_MS } from "@/lib/constants";
import { person, post } from "./helpers";

const send = (body: unknown, options?: Parameters<typeof post>[2]) => POST(post("/api/leads", body, options), {});

describe("signup", () => {
  it("saves a valid lead as New, with a welcome email now and a reminder 24 hours later", async () => {
    const response = await send({ ...person, email: "  Alex@Example.test " });
    expect(response.status).toBe(201);
    const lead = await prisma.lead.findUniqueOrThrow({ where: { email: "alex@example.test" }, include: { emails: true } });
    expect(lead).toMatchObject({ name: person.name, phone: person.phone, status: "NEW" });
    const at = Object.fromEntries(lead.emails.map((e) => [e.emailType, e.scheduledAt.getTime() - lead.createdAt.getTime()]));
    expect(at).toEqual({ WELCOME: 0, REMINDER: DAY_MS });
  });

  it("names every missing field", async () => {
    const response = await send({ name: " ", email: "", phone: "" });
    expect(response.status).toBe(422);
    expect((await response.json()).fields).toEqual({
      name: "Enter your full name.", email: "Enter your email address.", phone: "Enter your phone number.",
    });
    expect(await prisma.lead.count()).toBe(0);
  });

  it.each(["alex", "alex@", "@example.test", "a b@example.test", "alex@example.test\r\nBcc: x@example.test"])("rejects the email %j", async (email) => {
    const response = await send({ ...person, email });
    expect(response.status).toBe(422);
    expect(Object.keys((await response.json()).fields)).toEqual(["email"]);
  });

  it.each(["123", "call me", "+1 555 555 0142 0000 0000"])("rejects the phone number %j", async (phone) => {
    expect(Object.keys((await (await send({ ...person, phone })).json()).fields)).toEqual(["phone"]);
  });

  it("refuses a second signup with the same email and says nothing about the first", async () => {
    await send(person);
    const response = await send({ ...person, name: "Someone Else", email: "ALEX@example.test" });
    expect(response.status).toBe(409);
    const text = await response.text();
    expect(JSON.parse(text).fields.email).toMatch(/already signed up/);
    expect(text).not.toContain(person.name);
    expect(await prisma.lead.count()).toBe(1);
    expect(await prisma.emailLog.count()).toBe(2);
  });

  it("keeps one lead when the same signup arrives twice at once", async () => {
    const statuses = (await Promise.all([send(person), send(person)])).map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);
    expect(await prisma.lead.count()).toBe(1);
  });

  it("refuses other websites, other formats and oversized bodies", async () => {
    expect((await send(person, { headers: { origin: "https://evil.example" } })).status).toBe(403);
    expect((await send(person, { headers: { "sec-fetch-site": "cross-site" } })).status).toBe(403);
    expect((await send("name=x", { headers: { "content-type": "application/x-www-form-urlencoded" } })).status).toBe(415);
    expect((await send("not json")).status).toBe(422);
    expect((await send({ ...person, name: "x".repeat(20_000) })).status).toBe(422);
    expect(await prisma.lead.count()).toBe(0);
  });

  it("keeps text that looks like SQL or HTML as plain text", async () => {
    await send({ ...person, name: `Rob'); DROP TABLE "Lead"; --<b>` });
    expect((await prisma.lead.findFirstOrThrow()).name).toBe(`Rob'); DROP TABLE "Lead"; --<b>`);
  });

  it("limits how many signups arrive in a short time", async () => {
    let last = 0;
    for (let i = 0; i < 61; i++) last = (await send({ ...person, email: `p${i}@example.test` })).status;
    expect(last).toBe(429);
    expect(await prisma.lead.count()).toBe(60);
  });
});
