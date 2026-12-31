"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { LEAD_STATUSES, STATUS_LABELS, type LeadStatus } from "@/lib/constants";
import type { Stats } from "@/lib/leads";

const shortDay = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const COLORS: Record<LeadStatus, string> = { NEW: "#2563eb", CONTACTED: "#f59e0b", PURCHASED: "#16a34a", LOST: "#ef4444" };

export function AcquisitionChart({ data }: { data: Stats["acquisition"] }) {
  return (
    <>
      <ChartContainer config={{ leads: { label: "Signups", color: "var(--chart-1)" } }} className="aspect-auto h-64 w-full" aria-hidden="true">
        <BarChart data={data} margin={{ top: 8, left: -28, right: 4 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={10} minTickGap={24} tickFormatter={shortDay} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
          <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent labelFormatter={(label) => shortDay(String(label))} />} />
          <Bar dataKey="leads" fill="var(--color-leads)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
      <table className="sr-only">
        <caption>Signups for each day</caption>
        <tbody>
          {data.map(({ date, leads }) => (
            <tr key={date}>
              <th scope="row">{shortDay(date)}</th>
              <td>{leads}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function StatusChart({ counts }: { counts: Stats["byStatus"] }) {
  const data = LEAD_STATUSES.map((status) => ({ status, label: STATUS_LABELS[status], leads: counts[status] }));
  return (
    <>
      <ChartContainer config={{ leads: { label: "Leads" } }} className="aspect-auto h-64 w-full" aria-hidden="true">
        <BarChart data={data} layout="vertical" margin={{ left: 12, right: 36 }} accessibilityLayer={false}>
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis type="category" dataKey="label" width={74} tickLine={false} axisLine={false} />
          <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent hideLabel />} />
          <Bar dataKey="leads" radius={[0, 4, 4, 0]} barSize={28} isAnimationActive={false}>
            {data.map(({ status }) => <Cell key={status} fill={COLORS[status]} />)}
            <LabelList dataKey="leads" position="right" offset={10} className="fill-foreground text-sm font-semibold" />
          </Bar>
        </BarChart>
      </ChartContainer>
      <ul className="sr-only">
        {data.map(({ status, label, leads }) => <li key={status}>{label}: {leads}</li>)}
      </ul>
    </>
  );
}
