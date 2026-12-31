import Link from "next/link";
import { LEAD_STATUSES, STATUS_LABELS, type LeadStatus } from "@/lib/constants";
import type { Stats } from "@/lib/leads";

const DOTS: Record<LeadStatus, string> = { NEW: "bg-blue-600", CONTACTED: "bg-warning", PURCHASED: "bg-success", LOST: "bg-destructive" };
const card = "rounded-xl border bg-card p-5 shadow-sm";
const value = "mt-1.5 text-3xl font-semibold tracking-tight";

export function StatCards({ stats }: { stats: Stats }) {
  return (
    <section aria-label="Lead statistics" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      <Link href="/dashboard/leads" className={`${card} transition-colors hover:border-primary`}>
        <p className="text-sm text-muted-foreground">Total Leads</p>
        <p className={value}>{stats.total}</p>
      </Link>
      {LEAD_STATUSES.map((status) => (
        <Link key={status} href={`/dashboard/leads?status=${status}`} className={`${card} transition-colors hover:border-primary`}>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <span aria-hidden="true" className={`size-2 rounded-full ${DOTS[status]}`} />
            {status === "NEW" ? "New Leads" : STATUS_LABELS[status]}
          </p>
          <p className={value}>{stats.byStatus[status]}</p>
        </Link>
      ))}
      <div className={card}>
        <p className="text-sm text-muted-foreground">Conversion Rate</p>
        <p className={value}>{stats.conversionRate}%</p>
      </div>
    </section>
  );
}
