"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};
const formats = {
  day: { day: "numeric", month: "short", year: "numeric" },
  minute: { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" },
} as const;

/** Times are saved in UTC and shown in the reader's own time zone. */
export function LocalTime({ value, format = "minute" }: { value: Date | string; format?: keyof typeof formats }) {
  const iso = new Date(value).toISOString();
  const text = (timeZone?: string) => new Intl.DateTimeFormat("en-US", { ...formats[format], timeZone }).format(new Date(iso));
  const shown = useSyncExternalStore(never, () => text(), () => text("UTC"));
  return (
    <time dateTime={iso} title={iso}>
      {shown}
    </time>
  );
}
