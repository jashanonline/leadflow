import { prisma } from "./prisma";
import type { BookingSettingsInput } from "./validation";

const DEFAULTS: BookingSettingsInput = { enabled: true, days: [1, 2, 3, 4, 5], fromHour: 9, toHour: 17, minutes: 30, timeZone: "America/New_York" };

export async function getBookingSettings(): Promise<BookingSettingsInput> {
  const row = await prisma.bookingSettings.findUnique({ where: { id: "team" } });
  if (!row) return DEFAULTS;
  const { enabled, fromHour, toHour, timeZone } = row;
  return { enabled, fromHour, toHour, timeZone, minutes: row.minutes as BookingSettingsInput["minutes"], days: row.days.split(",").filter(Boolean).map(Number) };
}

export async function saveBookingSettings({ days, ...rest }: BookingSettingsInput) {
  const data = { ...rest, days: [...new Set(days)].sort().join(",") };
  await prisma.bookingSettings.upsert({ where: { id: "team" }, create: { id: "team", ...data }, update: data });
}
