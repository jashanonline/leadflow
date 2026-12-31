import { SMTPServer } from "smtp-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/leads/route";
import { DAY_MS } from "@/lib/constants";
import { renderEmail, type SendEmail } from "@/lib/email";
import { MAX_ATTEMPTS, processDueJobs, RETRY_AFTER, STALE_AFTER } from "@/lib/email-jobs";
import { countLateEmails } from "@/lib/leads";
import { prisma } from "@/lib/prisma";
import { addLead, person, post } from "./helpers";
import { finishWork } from "./setup";

const start = new Date("2026-06-15T09:30:00Z");
const after = (ms: number) => new Date(start.getTime() + ms);
const job = (emailType: "WELCOME" | "REMINDER") => prisma.emailLog.findFirstOrThrow({ where: { emailType } });
const refused = Object.assign(new Error("connect ECONNREFUSED 10.0.0.7 user=secret"), { code: "ESOCKET" });

describe("the email jobs, with simulated time", () => {
  let sent: string[];
  const send: SendEmail = async (type, to) => void sent.push(`${type} ${to.email}`);
  beforeEach(() => {
    sent = [];
  });

  it("sends the welcome at once and the reminder exactly 24 hours after signup", async () => {
    await addLead("Ann", "NEW", start);
    await processDueJobs({ now: start, send });
    expect(sent).toEqual(["WELCOME ann@example.test"]);
    await processDueJobs({ now: after(DAY_MS - 1), send });
    expect(sent).toHaveLength(1);
    expect((await job("REMINDER")).deliveryStatus).toBe("PENDING");
    await processDueJobs({ now: after(DAY_MS), send });
    expect(sent).toEqual(["WELCOME ann@example.test", "REMINDER ann@example.test"]);
    expect(await job("REMINDER")).toMatchObject({ deliveryStatus: "SENT", sentAt: after(DAY_MS), attemptCount: 1, errorMessage: null });
  });

  it.each(["CONTACTED", "PURCHASED", "LOST"] as const)("skips the reminder for a %s lead and records why", async (status) => {
    await addLead("Ann", status, start);
    expect(await processDueJobs({ now: after(DAY_MS), send })).toMatchObject({ sent: 1, skipped: 1 });
    expect(sent).toEqual(["WELCOME ann@example.test"]);
    expect(await job("REMINDER")).toMatchObject({ deliveryStatus: "SKIPPED", sentAt: null, attemptCount: 0, errorMessage: expect.stringContaining("no longer New") });
  });

  it("does not send a reminder early when its saved time is wrong", async () => {
    await addLead("Ann", "NEW", start);
    await prisma.emailLog.updateMany({ data: { nextAttemptAt: start } });
    await processDueJobs({ now: after(60_000), send });
    expect(sent).toEqual(["WELCOME ann@example.test"]);
    expect(await job("REMINDER")).toMatchObject({ deliveryStatus: "PENDING", nextAttemptAt: after(DAY_MS), attemptCount: 0 });
  });

  it("never sends the same email twice, also with several workers at once", async () => {
    for (const name of ["Ann", "Bob", "Cy"]) await addLead(name, "NEW", start);
    const slow: SendEmail = async (type, to) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      await send(type, to);
    };
    const now = after(DAY_MS);
    await Promise.all(Array.from({ length: 4 }, () => processDueJobs({ now, send: slow })));
    await processDueJobs({ now: after(3 * DAY_MS), send });
    expect(sent).toHaveLength(6);
    expect(new Set(sent).size).toBe(6);
  });

  it("the database refuses a second reminder for one lead", async () => {
    const lead = await addLead("Ann", "NEW", start);
    const data = { leadId: lead.id, emailType: "REMINDER", scheduledAt: start, nextAttemptAt: start } as const;
    await expect(prisma.emailLog.create({ data })).rejects.toMatchObject({ code: "P2002" });
  });

  it("tries again after a temporary failure, and hides private details", async () => {
    await addLead("Ann", "NEW", start);
    await processDueJobs({ now: start, send: async () => Promise.reject(refused) });
    expect(await job("WELCOME")).toMatchObject({ deliveryStatus: "PENDING", attemptCount: 1, nextAttemptAt: after(RETRY_AFTER[0]), errorMessage: "The mail server could not be reached." });
    await processDueJobs({ now: after(RETRY_AFTER[0] - 1), send });
    expect(sent).toEqual([]);
    await processDueJobs({ now: after(RETRY_AFTER[0]), send });
    expect(await job("WELCOME")).toMatchObject({ deliveryStatus: "SENT", attemptCount: 2, errorMessage: null });
  });

  it("gives up after five attempts", async () => {
    await addLead("Ann", "NEW", start);
    const fail = vi.fn(async () => Promise.reject(refused));
    for (let i = 0, now = start; i < MAX_ATTEMPTS + 2; i++, now = new Date(now.getTime() + 2 * 3_600_000)) await processDueJobs({ now, send: fail, type: "WELCOME" });
    expect(fail).toHaveBeenCalledTimes(MAX_ATTEMPTS);
    expect(await job("WELCOME")).toMatchObject({ deliveryStatus: "FAILED", attemptCount: MAX_ATTEMPTS });
  });

  it("does not repeat an email that the server refuses for good", async () => {
    await addLead("Ann", "NEW", start);
    await processDueJobs({ now: start, send: async () => Promise.reject(Object.assign(new Error("no"), { responseCode: 550 })) });
    expect(await job("WELCOME")).toMatchObject({ deliveryStatus: "FAILED", attemptCount: 1 });
  });

  it("continues after a restart: interrupted and overdue emails still go out", async () => {
    await addLead("Ann", "NEW", start);
    await prisma.emailLog.updateMany({ where: { emailType: "WELCOME" }, data: { deliveryStatus: "PROCESSING", lockedAt: start, attemptCount: 1 } });
    await processDueJobs({ now: after(STALE_AFTER - 1), send });
    expect(sent).toEqual([]);
    await processDueJobs({ now: after(2 * DAY_MS), send });
    expect(sent.sort()).toEqual(["REMINDER ann@example.test", "WELCOME ann@example.test"]);
  });

  it("uses one minute in test mode, but not in production", async () => {
    vi.stubEnv("REMINDER_TEST_MODE", "true");
    await addLead("Ann", "NEW", start);
    await processDueJobs({ now: after(59_999), send });
    expect(sent).toEqual(["WELCOME ann@example.test"]);
    await processDueJobs({ now: after(60_000), send });
    expect(sent).toHaveLength(2);
    vi.stubEnv("NODE_ENV", "production");
    await addLead("Bob", "NEW", start);
    await processDueJobs({ now: after(60_000), send });
    expect(sent.filter((line) => line.includes("bob"))).toEqual(["WELCOME bob@example.test"]);
    vi.unstubAllEnvs();
  });

  it("notices when emails are late", async () => {
    await addLead("Ann", "NEW", start);
    expect(await countLateEmails(after(2 * 60_000).getTime())).toBe(0);
    expect(await countLateEmails(after(4 * 60_000).getTime())).toBe(1);
  });
});

describe("the emails themselves", () => {
  it("have the right subject, a text version and the first name", async () => {
    const welcome = await renderEmail("WELCOME", "Alex Morgan");
    expect(welcome.subject).toBe("Welcome to LeadFlow!");
    expect(welcome.text).toContain("Welcome, Alex\n");
    const reminder = await renderEmail("REMINDER", "Alex Morgan");
    expect(reminder.subject).toBe("Still interested in LeadFlow?");
    expect(reminder.html).toContain("Hi Alex, are you still interested?");
  });

  it("show HTML typed into the form as plain text", async () => {
    const { html } = await renderEmail("WELCOME", "<img/src=x>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img/src=x&gt;");
  });
});

describe("delivery to a real SMTP inbox", () => {
  const inbox: string[] = [];
  const server = new SMTPServer({
    authOptional: true,
    disabledCommands: ["STARTTLS"],
    onData(stream, _session, done) {
      let text = "";
      stream.on("data", (chunk: Buffer) => (text += chunk));
      stream.on("end", () => {
        inbox.push(text);
        done();
      });
    },
  });
  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    process.env.SMTP_HOST = "127.0.0.1";
    process.env.SMTP_PORT = String((server.server.address() as { port: number }).port);
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it("a signup through the API puts the welcome email in the inbox", async () => {
    expect((await POST(post("/api/leads", person), {})).status).toBe(201);
    await finishWork();
    expect(inbox).toHaveLength(1);
    expect(inbox[0]).toContain("Subject: Welcome to LeadFlow!");
    expect(inbox[0]).toContain("To: Alex Morgan <alex@example.test>");
    expect(inbox[0]).toMatch(/multipart\/alternative/);
    expect(await job("WELCOME")).toMatchObject({ deliveryStatus: "SENT", attemptCount: 1 });
  });

  it("a mail server that is down does not break the signup", async () => {
    vi.stubEnv("SMTP_PORT", "1");
    expect((await POST(post("/api/leads", person), {})).status).toBe(201);
    await finishWork();
    expect(await job("WELCOME")).toMatchObject({ deliveryStatus: "PENDING", attemptCount: 1 });
    vi.unstubAllEnvs();
  });

  it("refuses a mail server outside this computer", async () => {
    vi.stubEnv("SMTP_HOST", "smtp.example.com");
    await addLead("Ann", "NEW", start);
    await processDueJobs({ now: start });
    expect(await job("WELCOME")).toMatchObject({ deliveryStatus: "FAILED", errorMessage: expect.stringContaining("Blocked") });
    vi.unstubAllEnvs();
  });
});
