import type { Metadata } from "next";
import { EmailsView } from "@/components/dashboard/emails-view";
import { countLateEmails, listEmails } from "@/lib/leads";
import { requireUser } from "@/lib/session";
import { emailQuerySchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Email activity" };

export default async function EmailsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const query = { ...emailQuerySchema.parse(await searchParams), pageSize: 10 };
  const [list, late] = await Promise.all([listEmails(query), countLateEmails()]);
  return <EmailsView {...list} query={query} late={late} />;
}
