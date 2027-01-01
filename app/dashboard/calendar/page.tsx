import { CalendarClock, ChevronLeft, ChevronRight, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { BookingSettings } from "@/components/dashboard/booking-settings";
import { Button } from "@/components/ui/button";
import { getWeek } from "@/lib/booking";
import { TIME_ZONES } from "@/lib/constants";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Calendar" };

const querySchema = z.iso.date().refine((day) => day > "2000" && day < "2100").optional().catch(undefined);
const show = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const user = await requireUser();
  const { days, settings, today, previous, next } = await getWeek(querySchema.parse((await searchParams).week));
  const time = new Intl.DateTimeFormat("en-US", { timeZone: settings.timeZone, hour: "numeric", minute: "2-digit" });
  const calls = days.reduce((sum, day) => sum + day.calls.length, 0);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1">
          <Button variant="outline" size="icon" asChild><Link href={`/dashboard/calendar?week=${previous}`} aria-label="Previous week"><ChevronLeft /></Link></Button>
          <Button variant="outline" size="icon" asChild><Link href={`/dashboard/calendar?week=${next}`} aria-label="Next week"><ChevronRight /></Link></Button>
        </div>
        <h2 className="text-lg font-semibold">{show(days[0].day, { month: "short", day: "numeric" })} to {show(days[6].day, { month: "short", day: "numeric", year: "numeric" })}</h2>
        {!days.some((d) => d.day === today) && <Link href="/dashboard/calendar" className="text-sm font-medium text-primary hover:underline">This week</Link>}
        <div className="ml-auto">{user.role === "ADMIN" && <BookingSettings settings={settings} />}</div>
      </div>
      <p className="text-sm text-muted-foreground">{calls} {calls === 1 ? "call" : "calls"} this week. Times in {TIME_ZONES[settings.timeZone] ?? settings.timeZone}.{!settings.enabled && " Online booking is switched off."}</p>
      <ol aria-label="Week" className="grid gap-3 lg:grid-cols-7 lg:gap-0 lg:overflow-hidden lg:rounded-xl lg:border lg:bg-card lg:shadow-sm">
        {days.map(({ day, calls, followUps }) => (
          <li key={day} aria-label={show(day, { weekday: "long", month: "long", day: "numeric" })} className={cn("min-w-0 max-lg:rounded-xl max-lg:border max-lg:bg-card lg:min-h-[28rem] lg:border-r lg:last:border-r-0", !calls.length && !followUps.length && day !== today && "max-lg:hidden")}>
            <p className={cn("flex items-baseline gap-2 border-b px-3 py-3 text-sm lg:grid lg:gap-0", day === today && "bg-accent text-accent-foreground")}>
              <span className="text-muted-foreground">{show(day, { weekday: "short" })}</span>
              <span className="text-lg font-semibold">{show(day, { day: "numeric" })}</span>
            </p>
            <ul className="grid gap-2 p-2 text-sm">
              {calls.map((call) => (
                <li key={call.id}>
                  <Link href={`/dashboard/leads?lead=${call.lead.id}`} className="block rounded-lg bg-indigo-50 px-2.5 py-2 text-indigo-950 hover:bg-indigo-100">
                    <span className="flex items-center gap-1.5 font-semibold whitespace-nowrap"><Phone aria-hidden="true" className="size-3.5" /> {time.format(call.startsAt)}</span>
                    <span className="block truncate">{call.lead.name}</span>
                    <span className="block truncate">{call.minutes} minutes</span>
                  </Link>
                </li>
              ))}
              {followUps.map((lead) => (
                <li key={lead.id}>
                  <Link href={`/dashboard/leads?lead=${lead.id}`} className="block rounded-lg border px-2.5 py-2 hover:bg-muted">
                    <span className="flex items-center gap-1.5 text-muted-foreground"><CalendarClock aria-hidden="true" className="size-3.5" /> Follow up</span>
                    <span className="block truncate">{lead.name}</span>
                  </Link>
                </li>
              ))}
              {day === today && !calls.length && !followUps.length && <li className="px-1 py-2 text-muted-foreground">Nothing planned</li>}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
