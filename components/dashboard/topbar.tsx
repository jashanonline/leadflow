"use client";

import { Menu, Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { DashboardNav } from "@/components/dashboard/nav";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Notifications } from "@/lib/notifications";

const TITLES: Record<string, string> = { "/dashboard": "Overview", "/dashboard/pipeline": "Pipeline", "/dashboard/leads": "All Leads", "/dashboard/calendar": "Calendar", "/dashboard/quotes": "Quotes", "/dashboard/automations": "Automations", "/dashboard/reports": "Reports", "/dashboard/templates": "Templates", "/dashboard/team": "Team", "/dashboard/account": "My Account", "/dashboard/emails": "Email Activity" };

export function Topbar({ name, isAdmin, notifications }: { name: string; isAdmin: boolean; notifications: Notifications }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const initials = name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card px-4 sm:px-6 lg:px-8">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open menu">
            <Menu className="size-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 gap-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Pages of the dashboard</SheetDescription>
          <DashboardNav isAdmin={isAdmin} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <h1 className="mr-auto truncate text-lg font-semibold tracking-tight">{TITLES[path] ?? "Dashboard"}</h1>
      {path !== "/dashboard/leads" && path !== "/dashboard/pipeline" && (
        <form
          role="search"
          className="relative hidden w-64 sm:block"
          onSubmit={(event) => {
            event.preventDefault();
            const q = String(new FormData(event.currentTarget).get("q")).trim();
            router.push(`/dashboard/leads${q ? `?${new URLSearchParams({ q })}` : ""}`);
          }}
        >
          <Search aria-hidden="true" className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
          <Input type="search" name="q" aria-label="Search leads" placeholder="Search leads" maxLength={100} className="pl-9" />
        </form>
      )}
      <NotificationBell {...notifications} />
      <div className="flex items-center gap-2.5 text-sm font-medium">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-violet text-xs font-semibold text-white">{initials}</span>
        <span className="max-w-40 truncate max-sm:sr-only">{name}</span>
      </div>
    </header>
  );
}
