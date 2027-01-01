import { DAY_MS, LOST_LABELS, LOST_REASONS, SOURCE_LABELS } from "./constants";
import { prisma } from "./prisma";

const HOUR = 60 * 60 * 1000;
type Group = { label: string; leads: number; won: number; value: number };

const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : null);

/** Figures about the leads that arrived in the period. 0 days means all leads. */
export async function getReport(days: number, now = new Date()) {
  const leads = await prisma.lead.findMany({
    where: days ? { createdAt: { gte: new Date(now.getTime() - days * DAY_MS) } } : {},
    select: {
      status: true, value: true, source: true, utmSource: true, utmCampaign: true, lostReason: true, createdAt: true,
      owner: { select: { name: true } },
      activities: { where: { type: "STATUS" }, select: { createdAt: true }, orderBy: { createdAt: "asc" }, take: 1 },
    },
  });

  function groupBy(label: (lead: (typeof leads)[number]) => string | null) {
    const groups = new Map<string, Group>();
    for (const lead of leads) {
      const key = label(lead);
      if (key === null) continue;
      const group = groups.get(key) ?? { label: key, leads: 0, won: 0, value: 0 };
      group.leads += 1;
      if (lead.status === "PURCHASED") {
        group.won += 1;
        group.value += lead.value ?? 0;
      }
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => b.value - a.value || b.leads - a.leads || a.label.localeCompare(b.label));
  }

  const won = leads.filter((lead) => lead.status === "PURCHASED");
  const lost = leads.filter((lead) => lead.status === "LOST");
  const open = leads.filter((lead) => lead.status === "NEW" || lead.status === "CONTACTED");
  const sum = (list: typeof leads) => list.reduce((total, lead) => total + (lead.value ?? 0), 0);
  const waits = leads.flatMap((lead) => lead.activities.map((a) => a.createdAt.getTime() - lead.createdAt.getTime())).sort((a, b) => a - b);
  const middle = waits.length >> 1;
  const median = waits.length % 2 ? waits[middle] : (waits[middle - 1] + waits[middle]) / 2;

  return {
    leads: leads.length,
    won: won.length,
    wonValue: sum(won),
    open: open.length,
    openValue: sum(open),
    withoutValue: [...won, ...open].filter((lead) => lead.value === null).length,
    winRate: percent(won.length, won.length + lost.length),
    firstContactHours: waits.length ? Math.round((median / HOUR) * 10) / 10 : null,
    sources: groupBy((lead) => lead.utmSource ?? SOURCE_LABELS[lead.source]),
    campaigns: groupBy((lead) => lead.utmCampaign),
    owners: groupBy((lead) => lead.owner?.name ?? "No owner"),
    lost: [
      ...LOST_REASONS.map((reason) => ({ label: LOST_LABELS[reason], leads: lost.filter((lead) => lead.lostReason === reason).length })),
      { label: "No reason given", leads: lost.filter((lead) => lead.lostReason === null).length },
    ].filter((row) => row.leads > 0).sort((a, b) => b.leads - a.leads),
  };
}
export type Report = Awaited<ReturnType<typeof getReport>>;
