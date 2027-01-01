import { Prisma } from "@/generated/prisma/client";
import { DAY_MS, LEAD_STATUSES, LOST_LABELS, MAX_TAGS, money, readTags, STATUS_LABELS, writeTags, type ActivityType, type LeadSource, type LeadStatus } from "./constants";
import { notify } from "./notifications";
import { prisma } from "./prisma";
import { reminderDelayMs } from "./schedule";
import { scoreLead } from "./score";
import { importRowSchema, type BulkChanges, type EmailQuery, type LeadChanges, type LeadInput, type LeadQuery } from "./validation";

export class DuplicateEmailError extends Error {}

const isDuplicate = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
const digits = (phone: string) => phone.replace(/\D/g, "");

type Extra = { addedBy?: string; sendEmails?: boolean; source?: LeadSource; value?: number; tags?: string[]; utmSource?: string; utmCampaign?: string };

const FIRST_ENTRY: Record<LeadSource, string> = { WEBSITE: "Signed up on the website", MANUAL: "Added the lead", IMPORT: "Imported the lead from a file" };

/** Saves the lead and both of its email jobs together, or nothing at all. */
export async function registerLead({ name, email, phone }: LeadInput, now = new Date(), { addedBy, sendEmails = true, source = addedBy ? "MANUAL" : "WEBSITE", value, tags = [], utmSource, utmCampaign }: Extra = {}) {
  const reminderAt = new Date(now.getTime() + reminderDelayMs());
  try {
    return await prisma.lead.create({
      data: {
        name,
        email,
        phone,
        phoneDigits: digits(phone),
        source,
        value,
        tags: writeTags(tags),
        utmSource,
        utmCampaign,
        createdAt: now,
        statusChangedAt: now,
        ...(source === "WEBSITE" ? { notifications: notify(`${name} signed up`, now) } : {}),
        activities: { create: { type: "CREATED", text: FIRST_ENTRY[source], author: addedBy ?? name, createdAt: now } },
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

type Filters = Pick<LeadQuery, "q" | "status" | "owner" | "tag">;

function filterLeads({ q, status, owner, tag }: Filters, userId: string): Prisma.LeadWhereInput {
  const ownerId = owner === "me" ? userId : owner === "none" ? null : owner;
  return { ...searchLeads(q), ...(status ? { status } : {}), ...(owner ? { ownerId } : {}), ...(tag ? { tags: { contains: `|${tag}|` } } : {}) };
}

const rowFields = {
  id: true, name: true, email: true, phone: true, status: true, createdAt: true, updatedAt: true, followUpOn: true, value: true, tags: true,
  owner: { select: { id: true, name: true } },
  unsubscribedAt: true,
  bookings: { where: { status: "BOOKED" }, select: { startsAt: true }, orderBy: { startsAt: "desc" }, take: 1 },
  quotes: { where: { status: "SENT" }, select: { validUntil: true } },
} satisfies Prisma.LeadSelect;

const withScore = <T extends Parameters<typeof scoreLead>[0]>(lead: T) => ({ ...lead, score: scoreLead(lead) });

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
  return { leads: leads.map(withScore), ...info };
}
export type LeadRow = Awaited<ReturnType<typeof listLeads>>["leads"][number];

const COLUMN_SIZE = 30;

/** The newest leads of each status, with the full count. */
export function getBoard(filters: Filters, userId: string) {
  return Promise.all(
    LEAD_STATUSES.map(async (status) => {
      const where = filterLeads({ ...filters, status }, userId);
      const [all, leads] = await Promise.all([
        prisma.lead.aggregate({ where, _count: { _all: true }, _sum: { value: true } }),
        prisma.lead.findMany({ where, select: rowFields, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: COLUMN_SIZE }),
      ]);
      return { status, total: all._count._all, value: all._sum.value ?? 0, leads: leads.map(withScore) };
    }),
  );
}
export type Board = Awaited<ReturnType<typeof getBoard>>;

/** Open leads with a follow-up day up to tomorrow in UTC. The browser knows the reader's own "today" and decides the rest. */
export async function listFollowUps(now = Date.now()) {
  const until = new Date(now + DAY_MS).toISOString().slice(0, 10);
  const leads = await prisma.lead.findMany({
    where: { status: { in: ["NEW", "CONTACTED"] }, followUpOn: { lte: until } },
    select: rowFields,
    orderBy: [{ followUpOn: "asc" }, { createdAt: "asc" }],
    take: 50,
  });
  return leads.map(withScore);
}

/** The open leads with the highest score. Looks at the newest 500. */
export async function listHottest(count = 5) {
  const leads = await prisma.lead.findMany({ where: { status: { in: ["NEW", "CONTACTED"] } }, select: rowFields, orderBy: { createdAt: "desc" }, take: 500 });
  return leads.map(withScore).sort((a, b) => b.score!.points - a.score!.points).slice(0, count);
}

export function exportLeads(filters: Filters, userId: string) {
  return prisma.lead.findMany({
    where: filterLeads(filters, userId),
    select: { ...rowFields, source: true, lostReason: true, utmSource: true, utmCampaign: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

export async function getLead(id: string) {
  const lead = await prisma.lead.findUnique({
    where: { id },
    select: {
      ...rowFields,
      source: true,
      lostReason: true,
      utmSource: true,
      utmCampaign: true,
      bookings: { select: { id: true, startsAt: true, minutes: true, status: true }, orderBy: { startsAt: "desc" }, take: 10 },
      quotes: { select: { id: true, number: true, total: true, status: true, validUntil: true }, orderBy: { number: "desc" } },
      activities: { select: { id: true, type: true, text: true, author: true, createdAt: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 },
      emails: {
        select: { id: true, emailType: true, deliveryStatus: true, scheduledAt: true, sentAt: true, attemptCount: true, errorMessage: true, subject: true, body: true },
        orderBy: { scheduledAt: "asc" },
      },
    },
  });
  return lead && { ...lead, score: scoreLead({ ...lead, bookings: lead.bookings.filter((b) => b.status === "BOOKED"), quotes: lead.quotes.filter((q) => q.status === "SENT") }) };
}

export class UnknownOwnerError extends Error {}
export class NotLostError extends Error {}

const showDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Saves the changes and writes them into the lead's history. Returns null when the lead does not exist. */
export async function updateLead(id: string, changes: LeadChanges, author: string) {
  try {
    const found = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.findUnique({ where: { id }, select: { ...rowFields, lostReason: true } });
      if (!lead) return false;
      const log: { type: ActivityType; text: string }[] = [];
      const data: Prisma.LeadUncheckedUpdateInput = {};

      if (changes.status && changes.status !== lead.status) {
        data.status = changes.status;
        data.statusChangedAt = new Date();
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
      if (changes.lostReason && (changes.status ?? lead.status) !== "LOST") throw new NotLostError();
      if (changes.lostReason !== undefined && changes.lostReason !== lead.lostReason) {
        data.lostReason = changes.lostReason;
        log.push({ type: "EDITED", text: changes.lostReason ? `Gave the reason: ${LOST_LABELS[changes.lostReason]}` : "Removed the reason" });
      } else if (data.status && lead.lostReason) data.lostReason = null; // The lead is open or sold again
      if (changes.value !== undefined && changes.value !== lead.value) {
        data.value = changes.value;
        log.push({ type: "EDITED", text: changes.value === null ? "Removed the value" : `Set the value to ${money(changes.value)}` });
      }
      const tags = changes.tags && writeTags(changes.tags);
      if (tags !== undefined && tags !== lead.tags) {
        data.tags = tags;
        log.push({ type: "EDITED", text: tags ? `Changed the tags to ${readTags(tags).join(", ")}` : "Removed all tags" });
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

/** Also deletes the emails and history of each lead. */
export const deleteLeads = async (ids: string[]) => (await prisma.lead.deleteMany({ where: { id: { in: ids } } })).count;
export const deleteLead = async (id: string) => (await deleteLeads([id])) > 0;

/** The same change for many leads. Each one gets its own line in the history. */
export async function updateLeads({ ids, addTag, ...changes }: BulkChanges, author: string) {
  let changed = 0;
  for (const id of new Set(ids)) {
    const lead = await prisma.lead.findUnique({ where: { id }, select: { tags: true } });
    if (!lead) continue;
    const tags = readTags(lead.tags);
    const tagged = addTag && !tags.includes(addTag) && tags.length < MAX_TAGS ? { tags: [...tags, addTag] } : {};
    if (await updateLead(id, { ...changes, ...tagged }, author)) changed += 1;
  }
  return changed;
}

/** Saves the good lines of a file and says what is wrong with the others. Imported people get no automatic emails. */
export async function importLeads(rows: unknown[], author: string) {
  const result = { added: 0, duplicates: 0, problems: [] as { line: number; text: string }[] };
  for (const [i, row] of rows.entries()) {
    const parsed = importRowSchema.safeParse(row);
    if (!parsed.success) {
      result.problems.push({ line: i + 1, text: parsed.error.issues[0].message });
      continue;
    }
    const { value, tags, ...person } = parsed.data;
    try {
      await registerLead(person, new Date(), { addedBy: author, source: "IMPORT", sendEmails: false, value, tags });
      result.added += 1;
    } catch (error) {
      if (!(error instanceof DuplicateEmailError)) throw error;
      result.duplicates += 1;
    }
  }
  return result;
}

/** Every tag in use, for the filter. */
export async function listTags() {
  const rows = await prisma.lead.findMany({ where: { tags: { not: "" } }, select: { tags: true }, distinct: ["tags"] });
  return [...new Set(rows.flatMap((row) => readTags(row.tags)))].sort();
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
      id: true, emailType: true, deliveryStatus: true, scheduledAt: true, sentAt: true, attemptCount: true, errorMessage: true, subject: true,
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
