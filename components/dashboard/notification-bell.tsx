"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LocalTime } from "@/components/dashboard/local-time";
import { useSend } from "@/components/dashboard/use-send";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Notifications } from "@/lib/notifications";

/** What customers did. The dashboard reads itself again every 20 seconds, and the number follows. */
export function NotificationBell({ items, unseen }: Notifications) {
  const { send } = useSend();
  const [open, setOpen] = useState(false);
  function change(next: boolean) {
    setOpen(next);
    if (next && unseen) void send("POST", "/api/notifications");
  }
  return (
    <Sheet open={open} onOpenChange={change}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unseen ? `Notifications, ${unseen} new` : "Notifications"}>
          <Bell className="size-5" />
          {unseen > 0 && <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-xs font-semibold text-white">{unseen > 99 ? "99+" : unseen}</span>}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full! gap-0 overflow-y-auto sm:max-w-sm!">
        <SheetHeader className="border-b p-6 pr-14">
          <SheetTitle className="text-xl font-semibold tracking-tight">Notifications</SheetTitle>
          <SheetDescription>What your leads did</SheetDescription>
        </SheetHeader>
        {items.length ? (
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={`/dashboard/leads?lead=${item.leadId}`} onClick={() => setOpen(false)} className="grid gap-1 px-6 py-4 text-sm hover:bg-muted">
                  <span className="font-medium break-words">{item.text}</span>
                  <span className="text-muted-foreground"><LocalTime value={item.createdAt} /></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-6 text-muted-foreground">Nothing yet. New signups, booked calls and answered quotes appear here.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}
