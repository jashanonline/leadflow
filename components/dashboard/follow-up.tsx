"use client";

import { CalendarClock } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { StatusBadge } from "@/components/status-badge";
import type { LeadRow } from "@/lib/leads";
import { cn } from "@/lib/utils";

const never = () => () => {};
const localDay = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};
/** The reader's own calendar day. The server does not know it, so it is null there. */
const useToday = () => useSyncExternalStore(never, localDay, () => null);

const showDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Nothing is shown without a date, or when the lead is already won or lost. */
export function FollowUpDay({ lead, className }: { lead: Pick<LeadRow, "followUpOn" | "status">; className?: string }) {
  const today = useToday();
  const day = lead.followUpOn;
  if (!day || lead.status === "PURCHASED" || lead.status === "LOST") return null;
  const late = today !== null && day < today;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm whitespace-nowrap", late ? "font-medium text-red-700" : day === today ? "font-medium text-amber-800" : "text-muted-foreground", className)}>
      <CalendarClock aria-hidden="true" className="size-4" />
      {late ? `Overdue, ${showDay(day)}` : day === today ? "Today" : showDay(day)}
    </span>
  );
}

/** Who to call today, with the oldest date first. */
export function FollowUps({ leads, userId }: { leads: LeadRow[]; userId: string }) {
  const today = useToday();
  const due = leads.filter((lead) => today === null || lead.followUpOn! <= today);
  return (
    <section aria-labelledby="follow-ups" className="min-w-0 rounded-xl border bg-card shadow-sm">
      <div className="border-b px-5 py-4 sm:px-6">
        <h2 id="follow-ups" className="font-semibold">Follow up today{due.length > 0 && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-sm text-accent-foreground">{due.length}</span>}</h2>
      </div>
      {due.length ? (
        <ul className="max-h-96 divide-y overflow-y-auto">
          {due.map((lead) => (
            <li key={lead.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-sm sm:px-6">
              <div className="min-w-0 flex-1 basis-44">
                <Link href={`/dashboard/leads?lead=${lead.id}`} className="block truncate font-medium hover:text-primary">{lead.name}</Link>
                <span className="block truncate text-muted-foreground">{lead.owner ? (lead.owner.id === userId ? "You" : lead.owner.name) : "No owner"}</span>
              </div>
              <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="font-medium text-primary hover:underline">{lead.phone}</a>
              <FollowUpDay lead={lead} className="sm:w-36" />
              <StatusBadge status={lead.status} className="sm:w-24" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-6 py-10 text-center text-muted-foreground">Nobody to follow up with today. Set a follow-up date in the details of a lead.</p>
      )}
    </section>
  );
}
