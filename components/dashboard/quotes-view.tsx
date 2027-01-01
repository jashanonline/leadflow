"use client";

import { Copy, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Confirm } from "@/components/dashboard/confirm";
import { QuoteBadge } from "@/components/dashboard/quote-badge";
import { useSend } from "@/components/dashboard/use-send";
import { Button } from "@/components/ui/button";
import { money } from "@/lib/constants";
import { showDay } from "@/lib/quote-state";
import type { QuoteRow } from "@/lib/quotes";

export function QuotesView({ quotes }: { quotes: QuoteRow[] }) {
  const { send, sending } = useSend();
  const [asking, setAsking] = useState<QuoteRow | null>(null);
  const sum = (state: QuoteRow["state"]) => quotes.filter((q) => q.state === state).reduce((total, q) => total + q.total, 0);
  const count = (state: QuoteRow["state"]) => quotes.filter((q) => q.state === state).length;
  const answered = count("ACCEPTED") + count("DECLINED");

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("The link is copied.");
    } catch {
      toast.error("The link could not be copied. Open the quote and copy its address.");
    }
  }
  async function withdraw() {
    const answer = await send("DELETE", `/api/quotes/${asking!.id}`);
    if (!answer.ok) return toast.error(answer.error);
    toast.success(`Quote ${asking!.number} is withdrawn.`);
    setAsking(null);
  }
  const tiles = [["Open", money(sum("SENT")), `${count("SENT")} waiting for an answer`], ["Accepted", money(sum("ACCEPTED")), `${count("ACCEPTED")} ${count("ACCEPTED") === 1 ? "quote" : "quotes"}`], ["Acceptance rate", answered ? `${Math.round((count("ACCEPTED") / answered) * 100)}%` : "None yet", "Of all answered quotes"]];

  return (
    <div className="grid gap-4">
      <dl className="grid gap-4 sm:grid-cols-3">
        {tiles.map(([label, value, text]) => <div key={label} className="rounded-xl border bg-card p-5 shadow-sm"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 text-2xl font-semibold tracking-tight">{value}</dd><dd className="text-sm text-muted-foreground">{text}</dd></div>)}
      </dl>
      {quotes.length ? (
        <ul aria-label="Quotes" className="divide-y rounded-xl border bg-card text-sm shadow-sm">
          {quotes.map((quote) => (
            <li key={quote.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4">
              <div className="min-w-0 flex-1 basis-44">
                <p className="font-medium">Quote {quote.number}</p>
                <Link href={`/dashboard/leads?lead=${quote.lead.id}`} className="block truncate text-muted-foreground hover:text-primary">{quote.lead.name}</Link>
              </div>
              <span className="w-20 text-right text-base font-semibold tabular-nums">{money(quote.total)}</span>
              <span className="w-24"><QuoteBadge state={quote.state} /></span>
              <span className="w-44 text-muted-foreground">Valid until {showDay(quote.validUntil)}</span>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label={`Copy the link of quote ${quote.number}`} title="Copy link" onClick={() => copy(quote.link)}><Copy /></Button>
                <Button variant="ghost" size="icon" asChild title="Open"><a href={quote.link} target="_blank" rel="noreferrer" aria-label={`Open quote ${quote.number} in a new tab`}><ExternalLink /></a></Button>
                <Button variant="ghost" size="sm" className={quote.state === "SENT" ? undefined : "invisible"} onClick={() => setAsking(quote)}>Withdraw</Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-center gap-2 rounded-xl border bg-card px-6 py-16 text-center shadow-sm">
          <p className="text-lg font-medium">No quotes yet</p>
          <p className="text-muted-foreground">Open a lead and choose &quot;New quote&quot; to write the first one.</p>
        </div>
      )}
      <Confirm open={asking !== null} title={`Withdraw quote ${asking?.number ?? ""}?`} description="The customer can no longer accept it. The quote stays in this list." action="Withdraw quote" busy={sending} onConfirm={withdraw} onClose={() => setAsking(null)} />
    </div>
  );
}
