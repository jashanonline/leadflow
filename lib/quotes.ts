import { randomUUID } from "node:crypto";
import { money } from "./constants";
import { getLead } from "./leads";
import { linkTo } from "./links";
import { notify } from "./notifications";
import { prisma } from "./prisma";
import { quoteDay, quoteState } from "./quote-state";
import type { QuoteInput } from "./validation";

export type QuoteItem = QuoteInput["items"][number];

export class PastDateError extends Error {}

export async function createQuote(leadId: string, { items, note, validUntil }: QuoteInput, author: { name: string; email: string }, now = new Date()) {
  if (validUntil < quoteDay(now)) throw new PastDateError();
  const total = items.reduce((sum, item) => sum + item.count * item.price, 0);
  const id = randomUUID();
  const found = await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findUnique({ where: { id: leadId }, select: { name: true, unsubscribedAt: true } });
    if (!lead) return false;
    const number = ((await tx.quote.aggregate({ _max: { number: true } }))._max.number ?? 1000) + 1;
    const body = `Hi ${lead.name.split(/\s+/)[0]},\n\nHere is your quote over ${money(total)}. You can read it and accept it online:\n${linkTo("quote", id)}\n\nDo you have a question? Just answer this email.\n\nBest regards,\n${author.name}`;
    await tx.lead.update({
      where: { id: leadId },
      data: {
        quotes: { create: { id, number, items: JSON.stringify(items), note, total, validUntil, author: author.name, createdAt: now } },
        activities: { create: { type: "QUOTE", text: `Created quote ${number} over ${money(total)}`, author: author.name, createdAt: now } },
        emails: lead.unsubscribedAt ? {} : { create: { emailType: "QUOTE", slot: id, subject: `Your quote ${number}`, body, replyTo: author.email, scheduledAt: now, nextAttemptAt: now, createdAt: now } },
      },
    });
    return true;
  });
  return found ? getLead(leadId) : null;
}

export async function getQuote(id: string) {
  const quote = await prisma.quote.findUnique({ where: { id }, include: { lead: { select: { name: true } } } });
  return quote && { ...quote, items: JSON.parse(quote.items) as QuoteItem[] };
}

/** The customer's answer. It counts once. Accepting marks the lead as Purchased with this total. */
export async function answerQuote(id: string, accept: boolean, name: string, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.quote.updateMany({
      where: { id, status: "SENT", validUntil: { gte: quoteDay(now) } },
      data: { status: accept ? "ACCEPTED" : "DECLINED", answeredBy: name || null, answeredAt: now },
    });
    if (!count) return false;
    const quote = await tx.quote.findUniqueOrThrow({ where: { id }, include: { lead: { select: { name: true, status: true } } } });
    const text = `${accept ? "accepted" : "declined"} quote ${quote.number} over ${money(quote.total)}`;
    const author = name || quote.lead.name;
    const bought = accept && quote.lead.status !== "PURCHASED";
    await tx.lead.update({
      where: { id: quote.leadId },
      data: {
        ...(accept ? { value: quote.total, lostReason: null } : {}),
        ...(bought ? { status: "PURCHASED", statusChangedAt: now } : {}),
        activities: {
          create: [
            { type: "QUOTE", text: text[0].toUpperCase() + text.slice(1), author, createdAt: now },
            ...(bought ? [{ type: "STATUS" as const, text: "Changed the status to Purchased, because the quote was accepted", author, createdAt: now }] : []),
          ],
        },
        notifications: notify(`${quote.lead.name} ${text}`, now),
      },
    });
    return true;
  });
}

export async function withdrawQuote(id: string, author: string) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.quote.updateMany({ where: { id, status: "SENT" }, data: { status: "WITHDRAWN" } });
    if (!count) return false;
    const { leadId, number } = await tx.quote.findUniqueOrThrow({ where: { id } });
    await tx.activity.create({ data: { leadId, type: "QUOTE", text: `Withdrew quote ${number}`, author } });
    return true;
  });
}

export async function listQuotes() {
  const quotes = await prisma.quote.findMany({
    select: { id: true, number: true, total: true, status: true, validUntil: true, createdAt: true, answeredAt: true, lead: { select: { id: true, name: true, email: true } } },
    orderBy: { number: "desc" },
    take: 200,
  });
  return quotes.map((quote) => ({ ...quote, state: quoteState(quote), link: linkTo("quote", quote.id) }));
}
export type QuoteRow = Awaited<ReturnType<typeof listQuotes>>[number];
