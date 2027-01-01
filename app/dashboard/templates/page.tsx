import type { Metadata } from "next";
import { TemplatesView } from "@/components/dashboard/templates-view";
import { requireUser } from "@/lib/session";
import { listTemplates } from "@/lib/templates";

export const metadata: Metadata = { title: "Templates" };

export default async function TemplatesPage() {
  await requireUser();
  return <TemplatesView templates={await listTemplates()} />;
}
