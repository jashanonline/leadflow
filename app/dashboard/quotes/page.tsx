import type { Metadata } from "next";
import { QuotesView } from "@/components/dashboard/quotes-view";
import { listQuotes } from "@/lib/quotes";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Quotes" };

export default async function QuotesPage() {
  await requireUser();
  return <QuotesView quotes={await listQuotes()} />;
}
