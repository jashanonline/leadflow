import type { Metadata } from "next";
import { AutomationsView } from "@/components/dashboard/automations-view";
import { listAutomations } from "@/lib/automations";
import { requireUser } from "@/lib/session";
import { listTemplates } from "@/lib/templates";

export const metadata: Metadata = { title: "Automations" };

export default async function AutomationsPage() {
  const user = await requireUser();
  const [automations, templates] = await Promise.all([listAutomations(), listTemplates()]);
  return <AutomationsView automations={automations} templates={templates} isAdmin={user.role === "ADMIN"} />;
}
