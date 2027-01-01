import type { Metadata } from "next";
import { LeadsView } from "@/components/dashboard/leads-view";
import { listLeads } from "@/lib/leads";
import { requireUser } from "@/lib/session";
import { listOwners } from "@/lib/team";
import { leadQuerySchema } from "@/lib/validation";

export const metadata: Metadata = { title: "All leads" };

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const params = await searchParams;
  const query = { ...leadQuerySchema.parse(params), pageSize: 10 };
  const [list, owners] = await Promise.all([listLeads(query, user.id), listOwners()]);
  // "?lead=ID" opens the details of that lead, which the overview links to.
  return <LeadsView {...list} owners={owners} isAdmin={user.role === "ADMIN"} query={query} openId={typeof params.lead === "string" ? params.lead : null} />;
}
