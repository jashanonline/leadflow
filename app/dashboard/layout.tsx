import type { Metadata } from "next";
import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { DashboardNav } from "@/components/dashboard/nav";
import { Topbar } from "@/components/dashboard/topbar";
import { listNotifications } from "@/lib/notifications";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const notifications = await listNotifications(user.id);
  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh border-r bg-card lg:block">
        <DashboardNav isAdmin={user.role === "ADMIN"} />
      </aside>
      <div className="min-w-0">
        <Topbar name={user.name} isAdmin={user.role === "ADMIN"} notifications={notifications} />
        <main className="mx-auto max-w-[90rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
      <AutoRefresh />
    </div>
  );
}
