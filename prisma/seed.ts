import "dotenv/config";
import type { DeliveryStatus, LeadStatus, LostReason } from "../generated/prisma/client";
import { listSlots } from "../lib/booking";
import { DAY_MS, STATUS_LABELS, writeTags } from "../lib/constants";
import { prisma } from "../lib/prisma";

// Made-up people. example.test can never receive mail, and 555-01xx numbers are reserved for fiction.
const HOUR = 60 * 60 * 1000;
const people: [name: string, status: LeadStatus, hoursAgo: number][] = [
  ["Hannah Pierce", "NEW", 2], ["Daniel Okafor", "NEW", 5], ["Mei Tanaka", "NEW", 9], ["Lucas Moreau", "CONTACTED", 14],
  ["Priya Nair", "NEW", 20], ["Marcus Lee", "CONTACTED", 27], ["Olivia Grant", "NEW", 33], ["Sofia Reyes", "PURCHASED", 46],
  ["Omar Haddad", "CONTACTED", 55], ["Grace Whitfield", "PURCHASED", 71], ["Emma Walsh", "LOST", 80], ["Karan Malhotra", "NEW", 98],
  ["Chloe Bennett", "CONTACTED", 121], ["Ingrid Solberg", "PURCHASED", 150], ["Mateo Alvarez", "LOST", 172], ["Isabelle Laurent", "CONTACTED", 203],
  ["Noah Fischer", "PURCHASED", 240], ["Amara Diallo", "NEW", 288], ["Tariq Aziz", "LOST", 330], ["Freya Lindqvist", "PURCHASED", 385],
  ["Jonah Whitaker", "CONTACTED", 432], ["Leila Farouk", "LOST", 500], ["Victor Santos", "PURCHASED", 570], ["Zoe Papadakis", "CONTACTED", 660],
];

// Days from today for a planned follow-up, and a made-up note.
const followUps: Record<string, number> = { "Lucas Moreau": 0, "Marcus Lee": -1, "Hannah Pierce": 0, "Omar Haddad": 2, "Isabelle Laurent": 5 };
const notes: Record<string, string> = {
  "Lucas Moreau": "Asked for the price list. Wants to talk again this week.",
  "Marcus Lee": "Did not pick up. Left a voicemail.",
  "Omar Haddad": "Interested, but needs to ask a colleague first.",
  "Sofia Reyes": "Bought after the demo call.",
  "Emma Walsh": "Chose another product.",
};
// Made-up amounts in dollars, tags, links and reasons.
const values: Record<string, number> = {
  "Hannah Pierce": 1200, "Daniel Okafor": 800, "Mei Tanaka": 2400, "Lucas Moreau": 3600, "Marcus Lee": 1500, "Sofia Reyes": 2400, "Omar Haddad": 5200,
  "Grace Whitfield": 1800, "Emma Walsh": 900, "Chloe Bennett": 1200, "Ingrid Solberg": 4800, "Mateo Alvarez": 2000, "Isabelle Laurent": 2900, "Noah Fischer": 1200,
  "Freya Lindqvist": 3600, "Jonah Whitaker": 1500, "Victor Santos": 2400, "Zoe Papadakis": 700,
};
const tags: Record<string, string[]> = { "Lucas Moreau": ["price list", "vip"], "Omar Haddad": ["vip"], "Ingrid Solberg": ["vip"], "Hannah Pierce": ["demo call"], "Marcus Lee": ["demo call"], "Isabelle Laurent": ["price list"] };
const links = [["google", "winter offer"], null, ["newsletter", "december news"], ["google", "winter offer"], ["facebook", "new year"], null] as const;
const reasons: Record<string, LostReason> = { "Emma Walsh": "COMPETITOR", "Mateo Alvarez": "PRICE", "Tariq Aziz": "NO_REPLY", "Leila Farouk": "PRICE" };
const templates = [
  { name: "After a call", subject: "Good to talk to you, {{first_name}}", body: "Hi {{first_name}},\n\nThank you for your time on the phone today.\n\nAs promised, here is a short summary of what we talked about. If I missed something, just answer this email.\n\nBest regards,\n{{my_name}}" },
  { name: "Could not reach you", subject: "I tried to call you", body: "Hi {{first_name}},\n\nI tried to call you today and could not reach you.\n\nWhich day and time suit you best this week? Answer this email and I will call you then.\n\nBest regards,\n{{my_name}}" },
  { name: "Price list", subject: "The prices you asked for", body: "Hi {{first_name}},\n\nYou asked about our prices. Tell me how many people are on your team, and I will send you an offer that fits.\n\nBest regards,\n{{my_name}}" },
];
const AUTHOR = "Sample Member";

/** Booked calls, quotes, an automation and notifications. */
async function addSales(now: Date) {
  const idOf = async (name: string) => (await prisma.lead.findFirstOrThrow({ where: { name }, select: { id: true } })).id;
  const { slots, settings } = await listSlots(now);
  for (const [i, name] of ["Hannah Pierce", "Omar Haddad", "Priya Nair", "Chloe Bennett"].entries()) {
    const startsAt = slots[3 + i * 9];
    if (!startsAt) break;
    await prisma.booking.create({ data: { leadId: await idOf(name), startsAt: new Date(startsAt), minutes: settings.minutes, timeZone: settings.timeZone, slotKey: startsAt } });
  }
  const day = (days: number) => new Date(now.getTime() + days * DAY_MS).toISOString().slice(0, 10);
  const quotes = [
    { name: "Sofia Reyes", text: "Team plan, 12 months", count: 12, price: 200, status: "ACCEPTED" },
    { name: "Mateo Alvarez", text: "Team plan, 10 months", count: 10, price: 200, status: "DECLINED" },
    { name: "Lucas Moreau", text: "Team plan, 12 months", count: 12, price: 300, status: "SENT" },
  ] as const;
  for (const [i, { name, text, count, price, status }] of quotes.entries()) {
    const answered = status !== "SENT";
    await prisma.quote.create({
      data: {
        number: 1001 + i, leadId: await idOf(name), items: JSON.stringify([{ text, count, price }]), total: count * price, validUntil: day(10), author: AUTHOR, status,
        createdAt: new Date(now.getTime() - (3 - i) * DAY_MS), answeredBy: answered ? name : null, answeredAt: answered ? new Date(now.getTime() - DAY_MS) : null,
      },
    });
  }
  const template = await prisma.emailTemplate.findFirstOrThrow({ where: { name: "Could not reach you" } });
  await prisma.automation.create({ data: { name: "Ask again after 3 days", status: "CONTACTED", delayHours: 72, templateId: template.id, activeFrom: now } });
  await prisma.notification.createMany({
    data: [
      { leadId: await idOf("Hannah Pierce"), text: "Hannah Pierce booked a call", createdAt: new Date(now.getTime() - HOUR) },
      { leadId: await idOf("Sofia Reyes"), text: "Sofia Reyes accepted quote 1001 over $2,400", createdAt: new Date(now.getTime() - DAY_MS) },
    ],
  });
}

async function main() {
  const now = Date.now();
  let added = 0;
  for (const [i, [name, status, hoursAgo]] of people.entries()) {
    const email = `${name.toLowerCase().replace(" ", ".")}@example.test`;
    if (await prisma.lead.findUnique({ where: { email }, select: { id: true } })) continue;
    const createdAt = new Date(now - hoursAgo * HOUR);
    const reminderAt = new Date(createdAt.getTime() + DAY_MS);
    const due = reminderAt.getTime() <= now;
    const reminder: DeliveryStatus = !due ? "PENDING" : status === "NEW" ? "SENT" : "SKIPPED";
    const failed = name === "Tariq Aziz"; // One failed email, so that state can be seen too
    const updatedAt = status === "NEW" ? createdAt : new Date(createdAt.getTime() + Math.min(hoursAgo / 2, 20) * HOUR);
    const day = followUps[name];
    await prisma.lead.create({
      data: {
        name, email, status, createdAt, updatedAt, statusChangedAt: updatedAt,
        value: values[name], tags: writeTags(tags[name] ?? []), lostReason: reasons[name],
        utmSource: links[i % links.length]?.[0], utmCampaign: links[i % links.length]?.[1],
        followUpOn: day === undefined ? null : new Date(now + day * DAY_MS).toISOString().slice(0, 10),
        activities: {
          create: [
            { type: "CREATED", text: "Signed up on the website", author: name, createdAt },
            ...(status === "NEW" ? [] : [{ type: "STATUS" as const, text: `Changed the status from New to ${STATUS_LABELS[status]}`, author: AUTHOR, createdAt: updatedAt }]),
            ...(notes[name] ? [{ type: "NOTE" as const, text: notes[name], author: AUTHOR, createdAt: new Date(updatedAt.getTime() + 60_000) }] : []),
          ],
        },
        phone: `(555) 555-01${String(i + 10)}`,
        phoneDigits: `55555501${i + 10}`,
        emails: {
          create: [
            {
              emailType: "WELCOME", scheduledAt: createdAt, nextAttemptAt: createdAt, createdAt,
              deliveryStatus: failed ? "FAILED" : "SENT",
              sentAt: failed ? null : new Date(createdAt.getTime() + 2000),
              attemptCount: failed ? 5 : 1,
              errorMessage: failed ? "The mail server could not be reached (ECONNREFUSED)." : null,
            },
            {
              emailType: "REMINDER", scheduledAt: reminderAt, nextAttemptAt: reminderAt, createdAt,
              deliveryStatus: reminder,
              sentAt: reminder === "SENT" ? new Date(reminderAt.getTime() + 30_000) : null,
              attemptCount: reminder === "SENT" ? 1 : 0,
              errorMessage: reminder === "SKIPPED" ? "Not sent, because the lead was no longer New." : null,
            },
          ],
        },
      },
    });
    added += 1;
  }
  // Only in a new database, so a template that the team deleted does not come back.
  if (added === people.length && !(await prisma.emailTemplate.count())) {
    await prisma.emailTemplate.createMany({ data: templates });
    await addSales(new Date(now));
  }
  console.log(added ? `Added ${added} made-up leads.` : "The made-up leads are already there. Nothing was changed.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
