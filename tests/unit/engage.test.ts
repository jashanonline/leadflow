import { beforeEach, describe, expect, it } from "vitest";
import { DELETE as dropRule, PATCH as switchRule } from "@/app/api/automations/[id]/route";
import { POST as addRule } from "@/app/api/automations/route";
import { DELETE as cancel, POST as book } from "@/app/api/bookings/route";
import { PATCH as saveHours } from "@/app/api/bookings/settings/route";
import { DELETE as teamCancel, POST as teamBook } from "@/app/api/leads/[id]/bookings/route";
import { POST as writeQuote } from "@/app/api/leads/[id]/quotes/route";
import { POST as signUp } from "@/app/api/leads/route";
import { POST as see } from "@/app/api/notifications/route";
import { DELETE as withdraw } from "@/app/api/quotes/[id]/route";
import { POST as answer } from "@/app/api/quotes/answer/route";
import { GET as slotsRoute } from "@/app/api/slots/route";
import { DELETE as dropTemplate } from "@/app/api/templates/[id]/route";
import { planAutomations } from "@/lib/automations";
import { bookCall, getWeek, listSlots, SlotTakenError } from "@/lib/booking";
import { DAY_MS } from "@/lib/constants";
import { processDueJobs } from "@/lib/email-jobs";
import type { Recipient } from "@/lib/email";
import { listHottest, updateLead } from "@/lib/leads";
import { readToken, tokenFor } from "@/lib/links";
import { listNotifications } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { answerQuote, createQuote } from "@/lib/quotes";
import { scoreLead } from "@/lib/score";
import { dayIn, momentIn } from "@/lib/time-zone";
import { addLead, get, logIn, params, person, post } from "./helpers";

const HOUR = 60 * 60 * 1000;
const del = (body: unknown = {}) => post("/", body, { method: "DELETE" });
const patch = (body: unknown) => post("/", body, { method: "PATCH" });
const makeAdmin = (id: string) => prisma.user.update({ where: { id }, data: { role: "ADMIN" } });
const history = async (leadId: string) => (await prisma.activity.findMany({ where: { leadId } })).map((a) => a.text);
const collect = () => {
  const sent: { type: string; to: Recipient }[] = [];
  return { sent, send: async (type: string, to: Recipient) => void sent.push({ type, to }) };
};
const items = [{ text: "Team plan", count: 12, price: 200 }];
const inDays = (n: number) => new Date(Date.now() + n * DAY_MS).toISOString().slice(0, 10);
const kim = { name: "Kim Team", email: "kim@example.test" };

it("keeps the private addresses closed without a login, and the settings for admins only", async () => {
  const c = params("x");
  const calls = [
    () => slotsRoute(get("/"), {}), () => teamBook(post("/", {}), c), () => teamCancel(del(), c), () => writeQuote(post("/", {}), c),
    () => withdraw(del(), c), () => see(post("/", {}), {}), () => addRule(post("/", {}), {}), () => switchRule(patch({}), c), () => dropRule(del(), c), () => saveHours(patch({}), {}),
  ];
  for (const call of calls) expect((await call()).status).toBe(401);
  await logIn();
  for (const call of calls.slice(-4)) expect((await call()).status).toBe(403);
});

describe("links that work without a login", () => {
  it("fit only one purpose and one lead", () => {
    const token = tokenFor("book", "a");
    expect(readToken("book", token)).toBe("a");
    expect(readToken("quote", token)).toBeNull();
    expect(readToken("unsubscribe", token)).toBeNull();
    expect(readToken("book", token.replace("a.", "b."))).toBeNull();
    expect(readToken("book", "a")).toBeNull();
  });

  it("refuse other websites and changed links", async () => {
    const lead = await addLead("Ann Link");
    const body = { token: tokenFor("book", lead.id), startsAt: (await listSlots()).slots[0], timeZone: "America/Toronto" };
    expect((await book(post("/", body, { headers: { origin: "https://other.test" } }), {})).status).toBe(403);
    expect((await book(post("/", { ...body, token: tokenFor("quote", lead.id) }), {})).status).toBe(422);
    expect((await answer(post("/", { token: tokenFor("book", lead.id), accept: true, name: "Ann Link" }), {})).status).toBe(422);
    expect(await prisma.booking.count()).toBe(0);
  });
});

describe("time zones", () => {
  it("keep 9:00 at 9:00 when summer time starts, and leave out a minute that does not exist", () => {
    const zone = "America/New_York";
    expect(new Date(momentIn("2027-03-12", 9 * 60, zone)!).toISOString()).toBe("2027-03-12T14:00:00.000Z");
    expect(new Date(momentIn("2027-03-15", 9 * 60, zone)!).toISOString()).toBe("2027-03-15T13:00:00.000Z");
    expect(momentIn("2027-03-14", 150, zone)).toBeNull();
    expect(new Date(momentIn("2027-01-04", 9 * 60, "Asia/Kolkata")!).toISOString()).toBe("2027-01-04T03:30:00.000Z");
    expect(dayIn(Date.parse("2027-01-04T02:00:00Z"), zone)).toBe("2027-01-03");
  });
});

describe("booking a call", () => {
  const monday = new Date("2027-01-04T15:10:00Z"); // 10:10 in New York

  it("offers working hours only, with 2 hours of notice", async () => {
    const { slots } = await listSlots(monday);
    expect(slots[0]).toBe("2027-01-04T17:30:00.000Z");
    expect(slots).toContain("2027-01-05T14:00:00.000Z"); // 9:00
    expect(slots).toContain("2027-01-05T21:30:00.000Z"); // 16:30, the last one
    expect(slots).not.toContain("2027-01-05T22:00:00.000Z");
    expect(slots.some((slot) => slot.startsWith("2027-01-09"))).toBe(false); // Saturday
  });

  it("saves the call, the history, a notification and two emails", async () => {
    const lead = await addLead("Ann Book");
    const startsAt = (await listSlots()).slots.at(-1)!;
    const response = await book(post("/", { token: tokenFor("book", lead.id), startsAt, timeZone: "Europe/London" }), {});
    expect(response.status).toBe(201);
    expect(await prisma.booking.findFirstOrThrow()).toMatchObject({ leadId: lead.id, startsAt: new Date(startsAt), timeZone: "Europe/London", status: "BOOKED" });
    const emails = await prisma.emailLog.findMany({ where: { emailType: "BOOKING" }, orderBy: { scheduledAt: "asc" } });
    expect(emails.map((e) => e.subject)).toEqual(["Your call is booked", "Your call starts in 1 hour"]);
    expect(emails[1].scheduledAt.getTime()).toBe(Date.parse(startsAt) - HOUR);
    expect(emails[0].body).toMatch(/GMT|BST/);
    expect((await history(lead.id)).some((text) => text.startsWith("Booked a call for"))).toBe(true);
    expect((await prisma.notification.findMany({ where: { leadId: lead.id } })).some((n) => n.text.startsWith("Ann Book booked a call"))).toBe(true);
  });

  it("gives a time away only once, even at the same moment", async () => {
    const [a, b] = [await addLead("Ann First"), await addLead("Ben Second")];
    const slot = (await listSlots()).slots[0];
    const results = await Promise.allSettled([bookCall(a.id, slot), bookCall(b.id, slot)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason).toBeInstanceOf(SlotTakenError);
    expect((await listSlots()).slots).not.toContain(slot);
    expect((await book(post("/", { token: tokenFor("book", b.id), startsAt: "2020-01-01T10:00:00.000Z", timeZone: "UTC" }), {})).status).toBe(409);
  });

  it("moves and cancels a call, frees the time, and sends no email about the old one", async () => {
    const lead = await addLead("Ann Move");
    const { slots } = await listSlots();
    await bookCall(lead.id, slots.at(-1)!);
    await bookCall(lead.id, slots.at(-2)!);
    expect(await prisma.booking.count({ where: { status: "BOOKED" } })).toBe(1);
    expect((await listSlots()).slots).toContain(slots.at(-1));
    expect((await cancel(del({ token: tokenFor("book", lead.id) }), {})).status).toBe(200);
    expect((await cancel(del({ token: tokenFor("book", lead.id) }), {})).status).toBe(404);
    const { sent, send } = collect();
    await processDueJobs({ now: new Date(Date.parse(slots.at(-1)!) - HOUR / 2), send, type: "BOOKING" });
    expect(sent).toEqual([]);
    expect(await prisma.emailLog.count({ where: { emailType: "BOOKING", deliveryStatus: "SKIPPED" } })).toBe(4);
  });

  it("holds the 24-hour reminder back when a call is booked", async () => {
    const lead = await addLead("Ann Calm");
    await bookCall(lead.id, (await listSlots()).slots.at(-1)!);
    const { send } = collect();
    await processDueJobs({ now: new Date(Date.now() + DAY_MS + 1000), send, type: "REMINDER" });
    expect(await prisma.emailLog.findFirst({ where: { emailType: "REMINDER" } })).toMatchObject({ deliveryStatus: "SKIPPED", errorMessage: "Not sent, because a call is already booked." });
  });

  it("follows the hours that an admin sets, and can be switched off", async () => {
    await makeAdmin((await logIn()).id);
    const hours = { enabled: true, days: [1, 2, 3, 4, 5, 6, 0], fromHour: 10, toHour: 11, minutes: 60, timeZone: "Asia/Kolkata" };
    expect((await saveHours(patch({ ...hours, toHour: 9 }), {})).status).toBe(422);
    expect((await saveHours(patch({ ...hours, days: [] }), {})).status).toBe(422);
    expect((await saveHours(patch({ ...hours, timeZone: "Mars/Base" }), {})).status).toBe(422);
    expect((await saveHours(patch(hours), {})).status).toBe(200);
    expect((await listSlots(monday)).slots[0]).toBe("2027-01-05T04:30:00.000Z");
    await saveHours(patch({ ...hours, enabled: false }), {});
    expect((await listSlots(monday)).slots).toEqual([]);
    expect((await (await signUp(post("/api/leads", person), {})).json()).booking).toBeNull();
  });

  it("gives a new signup a working link, and shows the call in the calendar", async () => {
    const { booking } = await (await signUp(post("/api/leads", person), {})).json();
    const id = readToken("book", booking)!;
    const slot = (await listSlots()).slots[0];
    await bookCall(id, slot);
    const week = await getWeek(dayIn(new Date(slot), "America/New_York"));
    expect(week.days.flatMap((d) => d.calls.map((c) => c.lead.name))).toEqual([person.name]);
    expect(week.days).toHaveLength(7);
  });
});

describe("quotes", () => {
  it("are written by the team, numbered, and sent with a link", async () => {
    await logIn();
    const lead = await addLead("Ann Quote");
    expect((await writeQuote(post("/", { items: [], validUntil: inDays(5) }), params(lead.id))).status).toBe(422);
    expect((await writeQuote(post("/", { items: [{ text: "x", count: 1, price: 1.5 }], validUntil: inDays(5) }), params(lead.id))).status).toBe(422);
    expect((await writeQuote(post("/", { items, validUntil: inDays(-3) }), params(lead.id))).status).toBe(422);
    const response = await writeQuote(post("/", { items, validUntil: inDays(5) }), params(lead.id));
    expect(response.status).toBe(201);
    expect((await response.json()).quotes).toMatchObject([{ number: 1001, total: 2400, status: "SENT" }]);
    const { sent, send } = collect();
    await processDueJobs({ send, type: "QUOTE" });
    expect(sent[0].to.subject).toBe("Your quote 1001");
    expect(sent[0].to.body).toContain("/quote/");
  });

  it("make the lead Purchased when they are accepted, and count one answer only", async () => {
    const lead = await addLead("Ann Accept");
    const { quotes: [quote] } = (await createQuote(lead.id, { items, note: "", validUntil: inDays(5) }, kim))!;
    const token = tokenFor("quote", quote.id);
    expect((await answer(post("/", { token, accept: true, name: "" }), {})).status).toBe(422);
    expect((await answer(post("/", { token, accept: true, name: "Ann Accept" }), {})).status).toBe(200);
    expect((await answer(post("/", { token, accept: false }), {})).status).toBe(409);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).toMatchObject({ status: "PURCHASED", value: 2400 });
    expect(await prisma.quote.findUniqueOrThrow({ where: { id: quote.id } })).toMatchObject({ status: "ACCEPTED", answeredBy: "Ann Accept" });
    expect(await history(lead.id)).toContain("Changed the status to Purchased, because the quote was accepted");
  });

  it("leave the lead open when declined, and can not be accepted when expired or withdrawn", async () => {
    await logIn();
    const lead = await addLead("Ann Decline");
    const add = async () => (await createQuote(lead.id, { items, note: "", validUntil: inDays(5) }, kim))!.quotes[0].id;
    const [declined, expired, withdrawn] = [await add(), await add(), await add()];
    expect(await answerQuote(declined, false, "")).toBe(true);
    expect(await answerQuote(expired, true, "Ann", new Date(Date.now() + 8 * DAY_MS))).toBe(false);
    expect((await withdraw(del(), params(withdrawn))).status).toBe(200);
    expect(await answerQuote(withdrawn, true, "Ann")).toBe(false);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).status).toBe("NEW");
  });
});

describe("automations", () => {
  const start = new Date("2027-02-01T10:00:00Z");
  const after = (hours: number) => new Date(start.getTime() + hours * HOUR);
  const rule = async () => {
    const template = await prisma.emailTemplate.create({ data: { name: "Again", subject: "Hi {{first_name}}", body: "Book: {{booking_link}} {{my_name}}" } });
    return prisma.automation.create({ data: { name: "Again", status: "NEW", delayHours: 72, templateId: template.id, activeFrom: start } });
  };

  it("send each lead one filled email after the waiting time", async () => {
    const { id } = await rule();
    const lead = await addLead("Ann Auto", "NEW", after(1));
    expect(await planAutomations(after(72))).toBe(0);
    expect(await planAutomations(after(73))).toBe(1);
    expect(await planAutomations(after(74))).toBe(0);
    const { sent, send } = collect();
    await processDueJobs({ now: after(74), send, type: "AUTOMATION" });
    expect(sent).toHaveLength(1);
    expect(sent[0].to.subject).toBe("Hi Ann");
    expect(sent[0].to.body).toContain(`/book/${lead.id}.`);
    expect(sent[0].to.body).not.toContain("{{");
    expect(await prisma.emailLog.count({ where: { slot: id } })).toBe(1);
  });

  it("leave out old, imported, unsubscribed and moved leads", async () => {
    await rule();
    await addLead("Old Lead", "NEW", after(-1));
    const gone = await addLead("Gone Lead", "NEW", after(1));
    await prisma.lead.update({ where: { id: gone.id }, data: { unsubscribedAt: after(2) } });
    const imported = await addLead("File Lead", "NEW", after(1));
    await prisma.emailLog.deleteMany({ where: { leadId: imported.id } });
    const moved = await addLead("Moved Lead", "NEW", after(1));
    await updateLead(moved.id, { status: "CONTACTED" }, "Kim");
    expect(await planAutomations(after(100))).toBe(0);
  });

  it("skip the email when the status changes or the rule is switched off before sending", async () => {
    const { id } = await rule();
    const [a] = [await addLead("Ann Late", "NEW", after(1)), await addLead("Ben Late", "NEW", after(1))];
    expect(await planAutomations(after(80))).toBe(2);
    await updateLead(a.id, { status: "LOST" }, "Kim");
    await prisma.automation.update({ where: { id }, data: { active: false } });
    const { sent, send } = collect();
    await processDueJobs({ now: after(81), send, type: "AUTOMATION" });
    expect(sent).toEqual([]);
  });

  it("are managed by admins, and protect their template", async () => {
    await makeAdmin((await logIn()).id);
    const template = await prisma.emailTemplate.create({ data: { name: "Used", subject: "s", body: "b" } });
    const input = { name: "Rule", status: "CONTACTED", delayHours: 24, templateId: template.id };
    expect((await addRule(post("/", { ...input, templateId: "none" }), {})).status).toBe(422);
    expect((await addRule(post("/", { ...input, delayHours: 0 }), {})).status).toBe(422);
    const { id } = await (await addRule(post("/", input), {})).json();
    expect((await dropTemplate(del(), params(template.id))).status).toBe(409);
    expect((await switchRule(patch({ active: false }), params(id))).status).toBe(200);
    expect((await dropRule(del(), params(id))).status).toBe(200);
    expect((await dropTemplate(del(), params(template.id))).status).toBe(200);
  });
});

describe("score", () => {
  const base = { status: "NEW" as const, value: null, createdAt: new Date(), unsubscribedAt: null, bookings: [], quotes: [] };

  it("rises with a call, a quote and the value, and falls with age", () => {
    expect(scoreLead(base)).toMatchObject({ points: 30, label: "Warm" });
    expect(scoreLead({ ...base, value: 5000, bookings: [{ startsAt: new Date(Date.now() + HOUR) }], quotes: [{ validUntil: inDays(3) }] })).toMatchObject({ points: 100, label: "Hot" });
    expect(scoreLead({ ...base, createdAt: new Date(Date.now() - 60 * DAY_MS) })).toMatchObject({ points: 0, label: "Cold" });
    expect(scoreLead({ ...base, status: "LOST" })).toBeNull();
  });

  it("puts the most promising open lead first", async () => {
    await addLead("Ann Cool");
    const hot = await addLead("Ben Warm");
    await updateLead(hot.id, { value: 4000 }, "Kim");
    await addLead("Cat Sold", "PURCHASED");
    expect((await listHottest()).map((lead) => lead.name)).toEqual(["Ben Warm", "Ann Cool"]);
  });
});

describe("notifications", () => {
  let id = "";
  beforeEach(async () => void (id = (await logIn()).id));

  it("count what this person has not seen, and nothing from the team itself", async () => {
    await signUp(post("/api/leads", person), {});
    expect(await listNotifications(id)).toMatchObject({ unseen: 1, items: [{ text: "Alex Morgan signed up" }] });
    await see(post("/", {}), {});
    expect((await listNotifications(id)).unseen).toBe(0);
    const lead = await prisma.lead.findFirstOrThrow();
    const slot = (await listSlots()).slots[0];
    expect((await teamBook(post("/", { startsAt: slot }), params(lead.id))).status).toBe(201);
    expect((await teamCancel(del(), params(lead.id))).status).toBe(200);
    expect((await listNotifications(id)).items).toHaveLength(1);
  });
});
