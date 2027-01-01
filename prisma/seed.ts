import "dotenv/config";
import type { DeliveryStatus, LeadStatus } from "../generated/prisma/client";
import { DAY_MS, STATUS_LABELS } from "../lib/constants";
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
const AUTHOR = "Sample Member";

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
        name, email, status, createdAt, updatedAt,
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
  console.log(added ? `Added ${added} made-up leads.` : "The made-up leads are already there. Nothing was changed.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
