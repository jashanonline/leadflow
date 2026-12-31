import { STATUS_STYLES } from "@/components/status-badge";
import { STATUS_LABELS, type LeadStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

const leads: [name: string, email: string, status: LeadStatus, when: string][] = [
  ["Nadia Romano", "nadia@example.test", "NEW", "9 min ago"],
  ["Theo Lambert", "theo@example.test", "NEW", "2 hours ago"],
  ["Ruth Mbeki", "ruth@example.test", "CONTACTED", "Yesterday"],
  ["Sam Keller", "sam@example.test", "PURCHASED", "2 days ago"],
  ["Ivy Donnelly", "ivy@example.test", "LOST", "4 days ago"],
];
const counts: [LeadStatus, number][] = [["NEW", 14], ["CONTACTED", 9], ["PURCHASED", 11], ["LOST", 6]];
const week = [3, 5, 4, 7, 6, 9, 6];

/** A drawing of the dashboard for the landing page. The numbers and people are made up. */
export function DashboardPreview() {
  return (
    <figure className="w-full">
      <div role="img" aria-label="Example of the LeadFlow dashboard with made-up leads and their statuses" className="overflow-hidden rounded-xl bg-card text-sm shadow-2xl shadow-indigo-950/40">
        <div className="flex items-end justify-between gap-6 border-b px-5 pt-5 pb-4">
          <div>
            <p className="text-muted-foreground">Signed up this week</p>
            <p className="mt-0.5 text-3xl font-semibold tracking-tight">40</p>
          </div>
          <div className="flex h-14 items-end gap-1.5">
            {week.map((n, i) => (
              <span key={i} className="w-5 rounded-t-sm bg-primary" style={{ height: `${(n / 9) * 100}%` }} />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-4 divide-x border-b">
          {counts.map(([status, n]) => (
            <div key={status} className="px-3 py-3 sm:px-5">
              <p className="text-xs text-muted-foreground sm:text-sm">{STATUS_LABELS[status]}</p>
              <p className="text-lg font-semibold">{n}</p>
            </div>
          ))}
        </div>
        <ul className="divide-y">
          {leads.map(([name, email, status, when]) => (
            <li key={name} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{name}</p>
                <p className="truncate text-muted-foreground">{email}</p>
              </div>
              <span className="hidden text-muted-foreground sm:block">{when}</span>
              <span className={cn("w-24 rounded-full py-1 text-center text-xs font-medium", STATUS_STYLES[status])}>{STATUS_LABELS[status]}</span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-4 text-sm text-indigo-100">Example with made-up people and numbers</figcaption>
    </figure>
  );
}
