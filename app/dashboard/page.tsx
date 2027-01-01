import Link from "next/link";
import { AcquisitionChart, StatusChart } from "@/components/dashboard/charts";
import { FollowUps } from "@/components/dashboard/follow-up";
import { LocalTime } from "@/components/dashboard/local-time";
import { ScoreLabel } from "@/components/dashboard/score";
import { StatCards } from "@/components/dashboard/stat-cards";
import { StatusBadge } from "@/components/status-badge";
import { money } from "@/lib/constants";
import { getStats, listFollowUps, listHottest, listLeads } from "@/lib/leads";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { daysSchema, leadQuerySchema } from "@/lib/validation";

const panel = "min-w-0 rounded-xl border bg-card shadow-sm";

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const user = await requireUser();
  const days = daysSchema.parse(Number((await searchParams).days));
  const [stats, { leads }, followUps, hottest] = await Promise.all([getStats(days), listLeads(leadQuerySchema.parse({ pageSize: 6 })), listFollowUps(), listHottest()]);

  return (
    <div className="grid gap-6">
      <StatCards stats={stats} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <FollowUps leads={followUps} userId={user.id} />
        <section aria-labelledby="hottest" className={panel}>
          <div className="border-b px-5 py-4 sm:px-6"><h2 id="hottest" className="font-semibold">Most promising leads</h2></div>
          {hottest.length ? (
            <ol className="divide-y">
              {hottest.map((lead) => (
                <li key={lead.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm sm:px-6">
                  <div className="min-w-0">
                    <Link href={`/dashboard/leads?lead=${lead.id}`} className="block truncate font-medium hover:text-primary">{lead.name}</Link>
                    <span className="block truncate text-muted-foreground">{lead.value === null ? lead.phone : money(lead.value)}</span>
                  </div>
                  <ScoreLabel score={lead.score} />
                </li>
              ))}
            </ol>
          ) : <p className="px-6 py-10 text-center text-muted-foreground">No open leads.</p>}
        </section>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <section className={cn(panel, "p-5 sm:p-6")}>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">New signups</h2>
              <p className="text-sm text-muted-foreground">{stats.acquisition.reduce((sum, d) => sum + d.leads, 0)} in the last {days} days (days in UTC)</p>
            </div>
            <div role="group" aria-label="Period" className="flex rounded-lg border p-1 text-sm font-medium">
              {[7, 30].map((n) => (
                <Link key={n} href={`/dashboard?days=${n}`} scroll={false} aria-current={n === days ? "true" : undefined} className={cn("rounded-md px-3 py-1", n === days ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {n} days
                </Link>
              ))}
            </div>
          </div>
          <AcquisitionChart data={stats.acquisition} />
        </section>
        <section className={cn(panel, "p-5 sm:p-6")}>
          <h2 className="font-semibold">Leads by status</h2>
          <p className="mb-6 text-sm text-muted-foreground">All {stats.total} leads</p>
          <StatusChart counts={stats.byStatus} />
        </section>
      </div>
      <section className={panel}>
        <div className="flex items-center justify-between border-b px-5 py-4 sm:px-6">
          <h2 className="font-semibold">Recent leads</h2>
          <Link href="/dashboard/leads" className="text-sm font-medium text-primary hover:underline">View all leads</Link>
        </div>
        {leads.length ? (
          <table className="w-full text-sm">
            <thead className="sr-only">
              <tr><th>Name</th><th>Phone</th><th>Signed up</th><th>Status</th></tr>
            </thead>
            <tbody className="divide-y">
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td className="max-w-0 py-3 pr-3 pl-5 sm:w-2/5 sm:pl-6">
                    <Link href={`/dashboard/leads?lead=${lead.id}`} className="block truncate font-medium hover:text-primary">{lead.name}</Link>
                    <span className="block truncate text-muted-foreground">{lead.email}</span>
                  </td>
                  <td className="hidden px-3 text-muted-foreground md:table-cell">{lead.phone}</td>
                  <td className="hidden px-3 text-muted-foreground sm:table-cell"><LocalTime value={lead.createdAt} /></td>
                  <td className="w-28 pr-5 pl-3 text-right sm:pr-6"><StatusBadge status={lead.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-6 py-12 text-center text-muted-foreground">No leads yet. Sign up on the homepage to see the first one here.</p>
        )}
      </section>
    </div>
  );
}
