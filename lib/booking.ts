import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { getBookingSettings } from "./booking-settings";
import { DAY_MS } from "./constants";
import { linkTo } from "./links";
import { notify } from "./notifications";
import { prisma } from "./prisma";
import { addDays, dayIn, momentIn, showTime, weekday } from "./time-zone";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAYS_AHEAD = 14;
const NOTICE = 2 * HOUR; // So the team has time to see a new booking

export class SlotTakenError extends Error {}

/** Every free start time in the next two weeks. */
export async function listSlots(now = new Date()) {
  const settings = await getBookingSettings();
  const { enabled, days, fromHour, toHour, minutes, timeZone } = settings;
  const slots: string[] = [];
  if (!enabled) return { slots, settings };
  const taken = await prisma.booking.findMany({
    where: { status: "BOOKED", startsAt: { gt: new Date(now.getTime() - DAY_MS), lt: new Date(now.getTime() + (DAYS_AHEAD + 2) * DAY_MS) } },
    select: { startsAt: true, minutes: true },
  });
  const today = dayIn(now, timeZone);
  for (let i = 0; i <= DAYS_AHEAD; i++) {
    const day = addDays(today, i);
    if (!days.includes(weekday(day))) continue;
    for (let minute = fromHour * 60; minute + minutes <= toHour * 60; minute += minutes) {
      const start = momentIn(day, minute, timeZone);
      if (start === null || start < now.getTime() + NOTICE) continue;
      const end = start + minutes * MINUTE;
      if (!taken.some((b) => b.startsAt.getTime() < end && b.startsAt.getTime() + b.minutes * MINUTE > start)) slots.push(new Date(start).toISOString());
    }
  }
  return { slots, settings };
}

const isTaken = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

type By = { author?: string; timeZone?: string };

/** Books a call, or moves the one that is already booked. Without an author, the customer did it. */
export async function bookCall(leadId: string, startsAt: string, { author, timeZone: zone }: By = {}, now = new Date()) {
  const start = new Date(startsAt);
  const { slots, settings } = await listSlots(now);
  if (!slots.includes(start.toISOString())) throw new SlotTakenError();
  const timeZone = zone ?? settings.timeZone;
  const id = randomUUID();
  try {
    return await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.findUnique({ where: { id: leadId }, select: { name: true, phone: true } });
      if (!lead) return null;
      const moved = await tx.booking.updateMany({ where: { leadId, status: "BOOKED", startsAt: { gt: now } }, data: { status: "CANCELLED", slotKey: null } });
      const teamTime = showTime(start, settings.timeZone);
      const verb = moved.count ? "moved the call to" : "booked a call for";
      const text = (opening: string) =>
        `Hi ${lead.name.split(/\s+/)[0]},\n\n${opening} ${showTime(start, timeZone)}.\n\nIt takes ${settings.minutes} minutes. We will call you on ${lead.phone}.\n\nTo choose another time or cancel, open this page:\n${linkTo("book", leadId)}`;
      const email = (slot: string, at: Date, subject: string, body: string) => ({ emailType: "BOOKING" as const, slot, subject, body, scheduledAt: at, nextAttemptAt: at, createdAt: now });
      await tx.lead.update({
        where: { id: leadId },
        data: {
          bookings: { create: { id, startsAt: start, minutes: settings.minutes, timeZone, slotKey: start.toISOString(), createdAt: now } },
          activities: { create: { type: "BOOKING", text: `${verb[0].toUpperCase()}${verb.slice(1)} ${teamTime}`, author: author ?? lead.name, createdAt: now } },
          emails: {
            create: [
              email(id, now, "Your call is booked", text("Your call is booked for")),
              email(`${id}:soon`, new Date(start.getTime() - HOUR), "Your call starts in 1 hour", text("A short reminder of your call on")),
            ],
          },
          ...(author ? {} : { notifications: notify(`${lead.name} ${verb} ${teamTime}`, now) }),
        },
      });
      return { id };
    });
  } catch (error) {
    throw isTaken(error) ? new SlotTakenError() : error;
  }
}

/** Cancels the coming call. False when there is none. */
export async function cancelCall(leadId: string, author?: string, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.booking.updateMany({ where: { leadId, status: "BOOKED", startsAt: { gt: now } }, data: { status: "CANCELLED", slotKey: null } });
    if (!count) return false;
    const { name } = await tx.lead.findUniqueOrThrow({ where: { id: leadId }, select: { name: true } });
    await tx.lead.update({
      where: { id: leadId },
      data: {
        activities: { create: { type: "BOOKING", text: "Cancelled the call", author: author ?? name, createdAt: now } },
        ...(author ? {} : { notifications: notify(`${name} cancelled the call`, now) }),
      },
    });
    return true;
  });
}

export const nextCall = (leadId: string, now = new Date()) =>
  prisma.booking.findFirst({ where: { leadId, status: "BOOKED", startsAt: { gt: now } }, select: { startsAt: true, minutes: true } });

/** Calls and follow-ups of one week that starts on the given Monday, in the time zone of the team. */
export async function getWeek(given: string | undefined, now = new Date()) {
  const settings = await getBookingSettings();
  const { timeZone } = settings;
  const today = dayIn(now, timeZone);
  const base = given ?? today;
  const monday = addDays(base, -((weekday(base) + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const lead = { select: { id: true, name: true, phone: true } };
  const [calls, followUps] = await Promise.all([
    prisma.booking.findMany({
      where: { status: "BOOKED", startsAt: { gte: new Date(Date.parse(monday) - DAY_MS), lt: new Date(Date.parse(monday) + 9 * DAY_MS) } },
      select: { id: true, startsAt: true, minutes: true, lead },
      orderBy: { startsAt: "asc" },
    }),
    prisma.lead.findMany({ where: { status: { in: ["NEW", "CONTACTED"] }, followUpOn: { gte: monday, lte: days[6] } }, select: { id: true, name: true, followUpOn: true }, orderBy: { name: "asc" } }),
  ]);
  return {
    settings,
    today,
    previous: addDays(monday, -7),
    next: addDays(monday, 7),
    days: days.map((day) => ({ day, calls: calls.filter((call) => dayIn(call.startsAt, timeZone) === day), followUps: followUps.filter((f) => f.followUpOn === day) })),
  };
}
export type Week = Awaited<ReturnType<typeof getWeek>>;
