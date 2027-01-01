"use client";

import { CalendarDays, ChartColumn, CircleUser, Columns3, FileText, LayoutDashboard, LoaderCircle, LogOut, Mail, ReceiptText, ShieldCheck, Users, Workflow } from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

const links = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/pipeline", label: "Pipeline", icon: Columns3 },
  { href: "/dashboard/leads", label: "All Leads", icon: Users },
  { href: "/dashboard/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/dashboard/quotes", label: "Quotes", icon: ReceiptText },
  { href: "/dashboard/reports", label: "Reports", icon: ChartColumn },
  { href: "/dashboard/emails", label: "Email Activity", icon: Mail },
  { href: "/dashboard/templates", label: "Templates", icon: FileText },
  { href: "/dashboard/automations", label: "Automations", icon: Workflow },
  { href: "/dashboard/team", label: "Team", icon: ShieldCheck, admin: true },
  { href: "/dashboard/account", label: "My Account", icon: CircleUser },
];
const item = "flex h-10 w-full shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors";

export function DashboardNav({ isAdmin, onNavigate }: { isAdmin: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  async function logOut() {
    setLeaving(true);
    try {
      await signOut({ redirect: false });
      router.replace("/login");
      router.refresh();
    } catch {
      setLeaving(false);
      toast.error("You are still logged in. Check your connection and try again.");
    }
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto p-4">
      <Link href="/dashboard" onClick={onNavigate} aria-label="LeadFlow dashboard" className="mb-7 px-2 pt-1">
        <Logo />
      </Link>
      <nav aria-label="Dashboard" className="grid gap-1">
        {links.filter((link) => !link.admin || isAdmin).map(({ href, label, icon: Icon }) => {
          const active = path === href;
          return (
            <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cn(item, active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
              <Icon aria-hidden="true" className="size-4.5" /> {label}
            </Link>
          );
        })}
      </nav>
      <button type="button" onClick={logOut} disabled={leaving} className={cn(item, "mt-auto max-h-10 cursor-pointer text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50")}>
        {leaving ? <LoaderCircle aria-hidden="true" className="size-4.5 animate-spin" /> : <LogOut aria-hidden="true" className="size-4.5" />} Logout
      </button>
    </div>
  );
}
