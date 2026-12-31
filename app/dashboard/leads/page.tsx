import type { Metadata } from "next";
import { LeadsView } from "@/components/dashboard/leads-view";
import { listLeads } from "@/lib/leads";
import { requireUser } from "@/lib/session";
import { leadQuerySchema } from "@/lib/validation";

export const metadata: Metadata = { title: "All leads" };

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const query = { ...leadQuerySchema.parse(await searchParams), pageSize: 10 };
  return <LeadsView {...await listLeads(query)} query={query} />;
}
