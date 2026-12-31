import { Prisma } from "@/generated/prisma/client";
import { DAY_MS, LEAD_STATUSES, type LeadStatus } from "./constants";
import { prisma } from "./prisma";
import { reminderDelayMs } from "./schedule";
import type { EmailQuery, LeadInput, LeadQuery } from "./validation";

export class DuplicateEmailError extends Error {}

/** Saves the lead and both of its email jobs together, or nothing at all. */
export async function registerLead(input: LeadInput, now = new Date()) {
  const reminderAt = new Date(now.getTime() + reminderDelayMs());
  try {
    return await prisma.lead.create({
      data: {
        ...input,
        phoneDigits: input.phone.replace(/\D/g, ""),
        createdAt: now,
        emails: {
          create: [
            { emailType: "WELCOME", scheduledAt: now, nextAttemptAt: now, createdAt: now },
            { emailType: "REMINDER", scheduledAt: reminderAt, nextAttemptAt: reminderAt, createdAt: now },
          ],
        },
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new DuplicateEmailError();
    }
    throw error;
  }
}

function searchLeads(q: string): Prisma.LeadWhereInput {
  if (!q) return {};
  const number = q.replace(/\D/g, "");
  const OR: Prisma.LeadWhereInput[] = [{ name: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }];
  // "5550142" also finds "(416) 555-0142"
  if (number.length >= 3 && /^[\d\s().+-]+$/.test(q)) OR.push({ phoneDigits: { contains: number } });
  return { OR };
}

const pageInfo = (total: number, page: number, pageSize: number) => {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return { total, pages, pageSize, page: Math.min(page, pages) };
};

export async function listLeads({ q, status, sort, page, pageSize }: LeadQuery) {
  const where: Prisma.LeadWhereInput = { ...searchLeads(q), ...(status ? { status } : {}) };
  const info = pageInfo(await prisma.lead.count({ where }), page, pageSize);
  const direction = sort === "oldest" ? "asc" : "desc";
  const leads = await prisma.lead.findMany({
    where,
    select: { id: true, name: true, email: true, phone: true, status: true, createdAt: true, updatedAt: true },
    orderBy: [{ createdAt: direction }, { id: direction }],
    skip: (info.page - 1) * pageSize,
    take: pageSize,
  });
  return { leads, ...info };
}
export type LeadRow = Awaited<ReturnType<typeof listLeads>>["leads"][number];

export function getLead(id: string) {
  return prisma.lead.findUnique({
    where: { id },
    select: {
      id: true, name: true, email: true, phone: true, status: true, createdAt: true, updatedAt: true,
      emails: {
        select: { id: true, emailType: true, deliveryStatus: true, scheduledAt: true, sentAt: true, attemptCount: true, errorMessage: true },
        orderBy: { scheduledAt: "asc" },
      },
    },
  });
}

/** Returns null when the lead does not exist. */
export async function updateLeadStatus(id: string, status: LeadStatus) {
  const { count } = await prisma.lead.updateMany({ where: { id }, data: { status } });
  return count ? getLead(id) : null;
}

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
