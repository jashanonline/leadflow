import { DAY_MS, type LeadStatus } from "./constants";
import { quoteDay } from "./quote-state";

type Input = {
  status: LeadStatus; value: number | null; createdAt: Date; unsubscribedAt: Date | null;
  bookings: { startsAt: Date }[]; quotes: { validUntil: string }[];
};
export type Score = { points: number; label: "Hot" | "Warm" | "Cold"; reasons: string[] };

/** How promising an open lead is, from 0 to 100. Sold and lost leads have no score. */
export function scoreLead({ status, value, createdAt, unsubscribedAt, bookings, quotes }: Input, now = Date.now()): Score | null {
  if (status === "PURCHASED" || status === "LOST") return null;
  const age = (now - createdAt.getTime()) / DAY_MS;
  const today = quoteDay(new Date(now));
  const rules: [applies: boolean, points: number, reason: string][] = [
    [bookings.some((b) => b.startsAt.getTime() > now), 35, "Booked a call"],
    [quotes.some((q) => q.validUntil >= today), 25, "Has an open quote"],
    [value !== null && value >= 3000, 20, "Worth $3,000 or more"],
    [value !== null && value >= 1000 && value < 3000, 15, "Worth $1,000 or more"],
    [status === "CONTACTED", 15, "In contact with the team"],
    [age < 3, 20, "Arrived in the last 3 days"],
    [age >= 3 && age < 14, 10, "Arrived in the last 2 weeks"],
    [age > 45, -10, "Arrived over 45 days ago"],
    [unsubscribedAt !== null, -20, "Unsubscribed from emails"],
  ];
  const active = rules.filter(([applies]) => applies);
  const points = Math.min(100, Math.max(0, active.reduce((sum, [, n]) => sum + n, 10)));
  return { points, label: points >= 60 ? "Hot" : points >= 30 ? "Warm" : "Cold", reasons: active.map(([, n, reason]) => `${reason} (${n > 0 ? "+" : ""}${n})`) };
}
