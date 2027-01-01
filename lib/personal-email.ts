import { randomUUID } from "node:crypto";
import { getLead } from "./leads";
import { linkTo } from "./links";
import { prisma } from "./prisma";

export class UnsubscribedError extends Error {}

/** Puts a written email in line. It goes through the same queue as the automatic ones, with the same new attempts. */
export async function writeEmail(leadId: string, { subject, body: text }: { subject: string; body: string }, author: { name: string; email: string }, now = new Date()) {
  const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { unsubscribedAt: true } });
  if (!lead) return null;
  if (lead.unsubscribedAt) throw new UnsubscribedError();
  const body = text.replaceAll("{{booking_link}}", linkTo("book", leadId));
  await prisma.lead.update({
    where: { id: leadId },
    data: {
      emails: { create: { emailType: "PERSONAL", slot: randomUUID(), subject, body, replyTo: author.email, scheduledAt: now, nextAttemptAt: now, createdAt: now } },
      activities: { create: { type: "EMAIL", text: `Wrote the email "${subject}"`, author: author.name, createdAt: now } },
    },
  });
  return getLead(leadId);
}
