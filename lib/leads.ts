import { Prisma } from "@/generated/prisma/client";
import { DAY_MS, LEAD_STATUSES, STATUS_LABELS, type ActivityType, type LeadStatus } from "./constants";
import { prisma } from "./prisma";
import { reminderDelayMs } from "./schedule";
import type { EmailQuery, LeadChanges, LeadInput, LeadQuery } from "./validation";

export class DuplicateEmailError extends Error {}

const isDuplicate = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
const digits = (phone: string) => phone.replace(/\D/g, "");

type Extra = { addedBy?: string; sendEmails?: boolean };

/** Saves the lead and both of its email jobs together, or nothing at all. */
export async function registerLead({ name, email, phone }: LeadInput, now = new Date(), { addedBy, sendEmails = true }: Extra = {}) {
  const reminderAt = new Date(now.getTime() + reminderDelayMs());
  try {
    return await prisma.lead.create({
      data: {
        name,
        email,
        phone,
        phoneDigits: digits(phone),
        source: addedBy ? "MANUAL" : "WEBSITE",
        createdAt: now,
        activities: { create: { type: "CREATED", text: addedBy ? "Added the lead" : "Signed up on the website", author: addedBy ?? name, createdAt: now } },
        emails: {
          create: sendEmails
            ? [
                { emailType: "WELCOME", scheduledAt: now, nextAttemptAt: now, createdAt: now },
                { emailType: "REMINDER", scheduledAt: reminderAt, nextAttemptAt: reminderAt, createdAt: now },
              ]
            : [],
        },
      },
    });
  } catch (error) {
    throw isDuplicate(error) ? new DuplicateEmailError() : error;
  }
}

function searchLeads(q: string): Prisma.LeadWhereInput {
  if (!q) return {};
  const number = digits(q);
  const OR: Prisma.LeadWhereInput[] = [{ name: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }];
  // "5550142" also finds "(416) 555-0142"
  if (number.length >= 3 && /^[\d\s().+-]+$/.test(q)) OR.push({ phoneDigits: { contains: number } });
  return { OR };
}

const pageInfo = (total: number, page: number, pageSize: number) => {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return { total, pages, pageSize, page: Math.min(page, pages) };
};

type Filters = Pick<LeadQuery, "q" | "status" | "owner">;

function filterLeads({ q, status, owner }: Filters, userId: string): Prisma.LeadWhereInput {
  const ownerId = owner === "me" ? userId : owner === "none" ? null : owner;
  return { ...searchLeads(q), ...(status ? { status } : {}), ...(owner ? { ownerId } : {}) };
}

const rowFields = {
  id: true, name: true, email: true, phone: true, status: true, createdAt: true, updatedAt: true, followUpOn: true,
  owner: { select: { id: true, name: true } },
} satisfies Prisma.LeadSelect;

export async function listLeads({ sort, page, pageSize, ...filters }: LeadQuery, userId = "") {
  const where = filterLeads(filters, userId);
  const info = pageInfo(await prisma.lead.count({ where }), page, pageSize);
  const direction = sort === "oldest" ? "asc" : "desc";
  const leads = await prisma.lead.findMany({
    where,
    select: rowFields,
    orderBy: [{ createdAt: direction }, { id: direction }],
    skip: (info.page - 1) * pageSize,
    take: pageSize,
  });
  return { leads, ...info };
}
export type LeadRow = Awaited<ReturnType<typeof listLeads>>["leads"][number];

const COLUMN_SIZE = 30;

/** The newest leads of each status, with the full count. */
export function getBoard(filters: Filters, userId: string) {
  return Promise.all(
    LEAD_STATUSES.map(async (status) => {
      const where = filterLeads({ ...filters, status }, userId);
      const [total, leads] = await Promise.all([
        prisma.lead.count({ where }),
        prisma.lead.findMany({ where, select: rowFields, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: COLUMN_SIZE }),
      ]);
      return { status, total, leads };
    }),
  );
}
export type Board = Awaited<ReturnType<typeof getBoard>>;

/** Open leads with a follow-up day up to tomorrow in UTC. The browser knows the reader's own "today" and decides the rest. */
export function listFollowUps(now = Date.now()) {
  const until = new Date(now + DAY_MS).toISOString().slice(0, 10);
  return prisma.lead.findMany({
    where: { status: { in: ["NEW", "CONTACTED"] }, followUpOn: { lte: until } },
    select: rowFields,
    orderBy: [{ followUpOn: "asc" }, { createdAt: "asc" }],
    take: 50,
  });
}

export function exportLeads(filters: Filters, userId: string) {
  return prisma.lead.findMany({
    where: filterLeads(filters, userId),
    select: { ...rowFields, source: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

export function getLead(id: string) {
  return prisma.lead.findUnique({
    where: { id },
    select: {
      ...rowFields,
      source: true,
      activities: { select: { id: true, type: true, text: true, author: true, createdAt: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 },
      emails: {
        select: { id: true, emailType: true, deliveryStatus: true, scheduledAt: true, sentAt: true, attemptCount: true, errorMessage: true },
        orderBy: { scheduledAt: "asc" },
      },
    },
  });
}

export class UnknownOwnerError extends Error {}

const showDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Saves the changes and writes them into the lead's history. Returns null when the lead does not exist. */
export async function updateLead(id: string, changes: LeadChanges, author: string) {
  try {
    const found = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.findUnique({ where: { id }, select: rowFields });
      if (!lead) return false;
      const log: { type: ActivityType; text: string }[] = [];
      const data: Prisma.LeadUncheckedUpdateInput = {};

      if (changes.status && changes.status !== lead.status) {
        data.status = changes.status;
        log.push({ type: "STATUS", text: `Changed the status from ${STATUS_LABELS[lead.status]} to ${STATUS_LABELS[changes.status]}` });
      }
      if (changes.ownerId !== undefined && changes.ownerId !== (lead.owner?.id ?? null)) {
        const owner = changes.ownerId && (await tx.user.findUnique({ where: { id: changes.ownerId }, select: { name: true } }));
        if (owner === null) throw new UnknownOwnerError();
        data.ownerId = changes.ownerId;
        log.push({ type: "OWNER", text: owner ? `Assigned the lead to ${owner.name}` : "Removed the owner" });
      }
      if (changes.followUpOn !== undefined && changes.followUpOn !== lead.followUpOn) {
        data.followUpOn = changes.followUpOn;
        log.push({ type: "FOLLOW_UP", text: changes.followUpOn ? `Planned a follow-up for ${showDay(changes.followUpOn)}` : "Removed the follow-up date" });
      }
      const edited = (["name", "email", "phone"] as const).filter((field) => changes[field] !== undefined && changes[field] !== lead[field]);
      for (const field of edited) data[field] = changes[field];
      if (data.phone) data.phoneDigits = digits(changes.phone!);
      if (edited.length) log.push({ type: "EDITED", text: `Changed the ${edited.join(" and ")}` });

      if (log.length) await tx.lead.update({ where: { id }, data: { ...data, activities: { create: log.map((entry) => ({ ...entry, author })) } } });
      return true;
    });
    return found ? getLead(id) : null;
  } catch (error) {
    throw isDuplicate(error) ? new DuplicateEmailError() : error;
  }
}

export async function addNote(leadId: string, text: string, author: string) {
  if (!(await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true } }))) return null;
  await prisma.activity.create({ data: { leadId, type: "NOTE", text, author } });
  return getLead(leadId);
}

/** Also deletes the lead's emails and history. */
export const deleteLead = async (id: string) => (await prisma.lead.deleteMany({ where: { id } })).count > 0;

export async function getStats(days: 7 | 30, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const since = new Date(today - (days - 1) * DAY_MS);
  const [groups, recent] = await Promise.all([
    prisma.lead.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.lead.findMany({ where: { createdAt: { gte: since, lte: now } }, select: { createdAt: true } }),
  ]);
  const byStatus = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0])) as Record<LeadStatus, number>;
  for (const group of groups) byStatus[group.status] = group._count._all;
  const total = LEAD_STATUSES.reduce((sum, s) => sum + byStatus[s], 0);

  const perDay = new Map<string, number>();
  for (let i = 0; i < days; i++) perDay.set(new Date(since.getTime() + i * DAY_MS).toISOString().slice(0, 10), 0);
  for (const { createdAt } of recent) {
    const day = createdAt.toISOString().slice(0, 10);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  return {
    total,
    byStatus,
    conversionRate: total ? Math.round((byStatus.PURCHASED / total) * 1000) / 10 : 0,
    days,
    acquisition: [...perDay].map(([date, leads]) => ({ date, leads })),
  };
}
export type Stats = Awaited<ReturnType<typeof getStats>>;

export async function listEmails({ q, type, status, page, pageSize }: EmailQuery) {
  const where: Prisma.EmailLogWhereInput = {
    ...(type ? { emailType: type } : {}),
    ...(status ? { deliveryStatus: status } : {}),
    ...(q ? { lead: { OR: [{ name: { contains: q } }, { email: { contains: q } }] } } : {}),
  };
  const info = pageInfo(await prisma.emailLog.count({ where }), page, pageSize);
  const emails = await prisma.emailLog.findMany({
    where,
    select: {
      id: true, emailType: true, deliveryStatus: true, scheduledAt: true, sentAt: true, attemptCount: true, errorMessage: true,
      lead: { select: { id: true, name: true, email: true } },
    },
    orderBy: [{ scheduledAt: "desc" }, { id: "desc" }],
    skip: (info.page - 1) * pageSize,
    take: pageSize,
  });
  return { emails, ...info };
}
export type EmailRow = Awaited<ReturnType<typeof listEmails>>["emails"][number];

/** Emails that should have gone out over 3 minutes ago, which means the worker is probably not running. */
export const countLateEmails = (now = Date.now()) =>
  prisma.emailLog.count({ where: { deliveryStatus: "PENDING", nextAttemptAt: { lt: new Date(now - 3 * 60_000) } } });
