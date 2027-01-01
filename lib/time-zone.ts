import { DAY_MS } from "./constants";

/** The calendar day in a time zone, like "2027-01-31". */
export const dayIn = (time: Date | number, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(time);

export const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

function offset(time: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(time);
  const at = (type: string) => Number(parts.find((part) => part.type === type)!.value);
  return Date.UTC(at("year"), at("month") - 1, at("day"), at("hour"), at("minute"), at("second")) - Math.floor(time / 1000) * 1000;
}

/** The moment when clocks in the time zone show this day and minute. Null for a minute that the change to summer time leaves out. */
export function momentIn(day: string, minute: number, timeZone: string) {
  const clock = Date.parse(`${day}T00:00:00Z`) + minute * 60_000;
  const first = clock - offset(clock, timeZone);
  const time = clock - offset(first, timeZone);
  return time + offset(time, timeZone) === clock ? time : null;
}

export const showTime = (time: Date | string, timeZone: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(time));
