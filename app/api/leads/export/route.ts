import { teamOnly } from "@/lib/api";
import { STATUS_LABELS } from "@/lib/constants";
import { toCsv } from "@/lib/csv";
import { exportLeads } from "@/lib/leads";
import { leadQuerySchema } from "@/lib/validation";

/** All leads that match the filters, as a file for Excel or Google Sheets. */
export const GET = teamOnly(async (request, _context, user) => {
  const leads = await exportLeads(leadQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams)), user.id);
  const time = (date: Date) => date.toISOString().slice(0, 16).replace("T", " ");
  const rows = leads.map((lead) => [
    lead.name, lead.email, lead.phone, STATUS_LABELS[lead.status], lead.owner?.name, lead.followUpOn,
    lead.source === "MANUAL" ? "Added by team" : "Website", time(lead.createdAt), time(lead.updatedAt),
  ]);
  const head = ["Name", "Email", "Phone", "Status", "Owner", "Follow-up", "Source", "Signed up (UTC)", "Last updated (UTC)"];
  return new Response(toCsv([head, ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
