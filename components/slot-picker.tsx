"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

type Props = { slots: string[]; timeZone: string; value: string | null; onChange: (slot: string) => void };
const choice = "cursor-pointer rounded-lg border text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50";

/** First the day, then the time. Both in the given time zone. */
export function SlotPicker({ slots, timeZone, value, onChange }: Props) {
  const format = (options: Intl.DateTimeFormatOptions, slot: string) => new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(new Date(slot));
  const days = Map.groupBy(slots, (slot) => format({ weekday: "short", month: "short", day: "numeric" }, slot));
  const [chosen, setChosen] = useState<string | null>(null);
  const day = chosen && days.has(chosen) ? chosen : days.keys().next().value;
  if (!day) return <p className="text-muted-foreground">There is no free time in the next two weeks.</p>;

  return (
    <div className="grid gap-5">
      <div role="group" aria-label="Day" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {[...days.keys()].map((name) => {
          const [weekday, date] = name.split(", ");
          return (
            <button key={name} type="button" aria-pressed={name === day} onClick={() => setChosen(name)} className={cn(choice, "grid px-2 py-2.5", name === day ? "border-primary bg-accent text-accent-foreground" : "bg-card hover:bg-muted")}>
              <span className="font-normal">{weekday}</span>{date}
            </button>
          );
        })}
      </div>
      <div role="group" aria-label="Time" className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto p-1 sm:grid-cols-4">
        {days.get(day)!.map((slot) => (
          <button key={slot} type="button" aria-pressed={slot === value} onClick={() => onChange(slot)} className={cn(choice, "px-2 py-2.5 tabular-nums", slot === value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
            {format({ hour: "numeric", minute: "2-digit" }, slot)}
          </button>
        ))}
      </div>
    </div>
  );
}
