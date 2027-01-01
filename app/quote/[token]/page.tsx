import type { Metadata } from "next";
import { PrintButton, QuoteAnswer } from "@/components/forms/quote-answer";
import { Logo } from "@/components/logo";
import { money } from "@/lib/constants";
import { readToken } from "@/lib/links";
import { quoteState, showDay } from "@/lib/quote-state";
import { getQuote } from "@/lib/quotes";

export const metadata: Metadata = { title: "Your quote", robots: { index: false }, referrer: "no-referrer" };

export default async function QuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const id = readToken("quote", token);
  const quote = id ? await getQuote(id) : null;
  if (!quote) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-6 px-5 py-12">
        <Logo />
        <h1 className="text-3xl font-semibold tracking-tight">Quote not found</h1>
        <p className="text-lg text-muted-foreground">This link is not complete. Please open it from the email again.</p>
      </main>
    );
  }
  const state = quoteState(quote);
  const answered = quote.answeredAt && showDay(quote.answeredAt.toISOString().slice(0, 10));
  const notice = {
    SENT: null,
    ACCEPTED: `Accepted by ${quote.answeredBy} on ${answered}. Thank you, we will contact you soon.`,
    DECLINED: `Declined on ${answered}. Thank you for letting us know.`,
    WITHDRAWN: "This quote was withdrawn. Please ask us for a new one.",
    EXPIRED: "This quote has expired. Please ask us for a new one.",
  }[state];
  return (
    <main className="min-h-dvh px-4 py-8 sm:py-14 print:p-0">
      <article className="mx-auto grid max-w-3xl gap-8 rounded-xl border bg-card p-6 shadow-sm sm:p-10 print:border-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4"><Logo /><PrintButton /></header>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Quote {quote.number}</h1>
          <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-3 [&_dd]:font-medium [&_dt]:text-sm [&_dt]:text-muted-foreground">
            <div><dt>For</dt><dd className="break-words">{quote.lead.name}</dd></div>
            <div><dt>From</dt><dd>{quote.author}, LeadFlow</dd></div>
            <div><dt>Valid until</dt><dd>{showDay(quote.validUntil)}</dd></div>
          </dl>
        </div>
        {notice && <p role="status" className={`rounded-lg px-4 py-3 ${state === "ACCEPTED" ? "bg-green-50 text-green-900" : "bg-muted"}`}>{notice}</p>}
        <table className="w-full">
          <thead className="border-b text-left text-sm text-muted-foreground">
            <tr><th className="pb-2 font-medium">Item</th><th className="hidden pb-2 text-right font-medium sm:table-cell">Quantity</th><th className="hidden pb-2 text-right font-medium sm:table-cell">Price</th><th className="pb-2 text-right font-medium">Amount</th></tr>
          </thead>
          <tbody className="divide-y">
            {quote.items.map((item, i) => (
              <tr key={i} className="align-top tabular-nums">
                <td className="py-3 pr-4 break-words">{item.text}<span className="block text-sm text-muted-foreground sm:hidden">{item.count} × {money(item.price)}</span></td>
                <td className="hidden py-3 text-right sm:table-cell">{item.count}</td>
                <td className="hidden py-3 text-right sm:table-cell">{money(item.price)}</td>
                <td className="py-3 text-right">{money(item.count * item.price)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2"><tr><th className="pt-4 text-left text-lg font-semibold">Total</th><td className="hidden sm:table-cell" colSpan={2} /><td className="pt-4 text-right text-xl font-semibold tabular-nums">{money(quote.total)}</td></tr></tfoot>
        </table>
        {quote.note && <p className="break-words whitespace-pre-wrap text-muted-foreground">{quote.note}</p>}
        {state === "SENT" && <QuoteAnswer token={token} total={money(quote.total)} />}
      </article>
    </main>
  );
}
