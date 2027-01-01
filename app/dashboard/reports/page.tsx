import type { Metadata } from "next";
import Link from "next/link";
import { money } from "@/lib/constants";
import { getReport, type Report } from "@/lib/reports";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { periodSchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Reports" };

const PERIODS: [number, string][] = [[30, "30 days"], [90, "90 days"], [365, "1 year"], [0, "All time"]];
const panel = "min-w-0 rounded-xl border bg-card shadow-sm";
const wait = (hours: number) => (hours < 48 ? `${hours} h` : `${Math.round(hours / 24)} days`);

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireUser();
  const given = (await searchParams).days;
  const days = periodSchema.parse(given === undefined ? undefined : Number(given));
  const report = await getReport(days);
  const figures: [label: string, value: string, detail: string][] = [
    ["Sales", money(report.wonValue), `${report.won} purchased`],
    ["Still open", money(report.openValue), `${report.open} new or contacted`],
    ["Win rate", report.winRate === null ? "None yet" : `${report.winRate}%`, "Purchased, of all decided leads"],
    ["Time to first change", report.firstContactHours === null ? "None yet" : wait(report.firstContactHours), "Typical wait until the status changes"],
  ];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground">{report.leads} {report.leads === 1 ? "lead" : "leads"} {days ? `that arrived in the last ${days} days` : "since the start"}</p>
        <div role="group" aria-label="Period" className="flex rounded-lg border bg-card p-1 text-sm font-medium">
          {PERIODS.map(([n, label]) => (
            <Link key={n} href={`/dashboard/reports?days=${n}`} scroll={false} aria-current={n === days ? "true" : undefined} className={cn("rounded-md px-3 py-1", n === days ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground")}>{label}</Link>
          ))}
        </div>
      </div>
      <section aria-label="Results" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {figures.map(([label, value, detail]) => (
          <div key={label} className={cn(panel, "p-5")}>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-1.5 text-3xl font-semibold tracking-tight">{value}</p>
            <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
          </div>
        ))}
      </section>
      {report.withoutValue > 0 && <p className="text-sm text-muted-foreground">{report.withoutValue} open or purchased {report.withoutValue === 1 ? "lead has" : "leads have"} no value yet and {report.withoutValue === 1 ? "counts" : "count"} as $0.</p>}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Groups title="Where leads come from" first="Source" rows={report.sources} />
        <Groups title="Results by owner" first="Owner" rows={report.owners} />
        <Groups title="Campaigns" first="Campaign" rows={report.campaigns} empty="No campaign links were used in this period. Add ?utm_source=google&utm_campaign=spring to the address of your page to see results here." />
        <section className={panel}>
          <h2 className="border-b px-5 py-4 font-semibold sm:px-6">Why leads were lost</h2>
          {report.lost.length ? (
            <ul className="grid gap-4 p-5 text-sm sm:px-6">
              {report.lost.map((row) => (
                <li key={row.label} className="grid gap-1.5">
                  <p className="flex justify-between gap-3"><span>{row.label}</span><span className="font-semibold">{row.leads}</span></p>
                  <Bar share={row.leads / report.lost[0].leads} />
                </li>
              ))}
            </ul>
          ) : <p className="px-5 py-8 text-sm text-muted-foreground sm:px-6">No lost leads in this period.</p>}
        </section>
      </div>
    </div>
  );
}

const Bar = ({ share }: { share: number }) => (
  <span aria-hidden="true" className="block h-2 rounded-full bg-muted"><span className="block h-full min-w-1 rounded-full bg-primary" style={{ width: `${share * 100}%` }} /></span>
);

function Groups({ title, first, rows, empty = "No leads in this period." }: { title: string; first: string; rows: Report["sources"]; empty?: string }) {
  const most = Math.max(1, ...rows.map((row) => row.leads));
  return (
    <section className={panel}>
      <h2 className="border-b px-5 py-4 font-semibold sm:px-6">{title}</h2>
      {rows.length ? (
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr className="[&_th]:font-medium"><th className="pt-3 pl-5 sm:pl-6">{first}</th><th className="px-3 pt-3 text-right">Leads</th><th className="px-3 pt-3 text-right">Purchased</th><th className="pt-3 pr-5 text-right sm:pr-6">Sales</th></tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row" className="w-2/5 max-w-0 py-3 pl-5 text-left font-medium sm:pl-6"><span className="mb-1.5 block truncate" title={row.label}>{row.label}</span><Bar share={row.leads / most} /></th>
                <td className="px-3 text-right tabular-nums">{row.leads}</td>
                <td className="px-3 text-right tabular-nums">{row.won}</td>
                <td className="pr-5 text-right font-semibold tabular-nums sm:pr-6">{money(row.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="px-5 py-8 text-sm break-words text-muted-foreground sm:px-6">{empty}</p>}
    </section>
  );
}
