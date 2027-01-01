"use client";

import { FilePlus2, LoaderCircle, Plus, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { QuoteBadge } from "@/components/dashboard/quote-badge";
import { useSend } from "@/components/dashboard/use-send";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DAY_MS, money, type QuoteStatus } from "@/lib/constants";
import { quoteState } from "@/lib/quote-state";

type Quote = { id: string; number: number; total: number; status: QuoteStatus; validUntil: string };
type Props<T> = { lead: { id: string; name: string; unsubscribedAt: string | null; quotes: Quote[] }; onSaved: (lead: T) => void };

export function QuoteSection<T>({ lead, onSaved }: Props<T>) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">Quotes</h3>
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}><FilePlus2 aria-hidden="true" /> New quote</Button>
      </div>
      {lead.quotes.length ? (
        <ul className="divide-y rounded-lg border">
          {lead.quotes.map((quote) => <li key={quote.id} className="flex items-center justify-between gap-3 px-4 py-3"><Link href="/dashboard/quotes" className="font-medium hover:text-primary">Quote {quote.number}</Link><span className="ml-auto tabular-nums">{money(quote.total)}</span><QuoteBadge state={quoteState(quote)} /></li>)}
        </ul>
      ) : <p className="text-muted-foreground">No quotes for this lead.</p>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto">{open && <QuoteForm<T> lead={lead} onSaved={onSaved} onClose={() => setOpen(false)} />}</DialogContent>
      </Dialog>
    </section>
  );
}

type Line = { key: number; text: string; count: string; price: string };

function QuoteForm<T>({ lead, onSaved, onClose }: Props<T> & { onClose: () => void }) {
  const { send, sending } = useSend();
  const [lines, setLines] = useState<Line[]>([{ key: 0, text: "", count: "1", price: "" }]);
  const [until, setUntil] = useState(() => new Date(Date.now() + 14 * DAY_MS).toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const total = lines.reduce((sum, line) => sum + (Number(line.count) * Number(line.price) || 0), 0);
  const edit = (key: number, change: Partial<Line>) => setLines(lines.map((line) => (line.key === key ? { ...line, ...change } : line)));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    const number = (text: string) => (text.trim() ? Number(text) : null);
    const answer = await send<T>("POST", `/api/leads/${lead.id}/quotes`, { items: lines.map((l) => ({ text: l.text, count: number(l.count), price: number(l.price) })), note, validUntil: until });
    if (answer.ok) {
      toast.success(lead.unsubscribedAt ? "The quote is saved. Copy its link on the Quotes page." : `The quote is on its way to ${lead.name}.`);
      onSaved(answer.data);
      onClose();
    } else setProblem(Object.values(answer.fields ?? {})[0] ?? answer.error);
  }
  return (
    <>
      <DialogHeader title={`Quote for ${lead.name}`} description={lead.unsubscribedAt ? "This person unsubscribed, so no email is sent. You can copy the link on the Quotes page." : "The lead gets an email with a link and can accept online."} />
      <form onSubmit={submit} noValidate aria-label="New quote" className="grid gap-5">
        <div className="grid gap-3">
          {lines.map((line, i) => (
            <div key={line.key} role="group" aria-label={`Line ${i + 1}`} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_5.5rem_7rem_2.5rem]">
              <Input aria-label="Description" placeholder="Description" maxLength={120} value={line.text} onChange={(event) => edit(line.key, { text: event.target.value })} className="col-span-3 sm:col-span-1" />
              <Input aria-label="Quantity" type="number" min={1} value={line.count} onChange={(event) => edit(line.key, { count: event.target.value })} />
              <Input aria-label="Price in dollars" placeholder="Price $" type="number" min={0} value={line.price} onChange={(event) => edit(line.key, { price: event.target.value })} />
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines(lines.filter((l) => l.key !== line.key))}><X /></Button>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3">
            <Button type="button" variant="outline" size="sm" disabled={lines.length >= 20} onClick={() => setLines([...lines, { key: Math.max(...lines.map((l) => l.key)) + 1, text: "", count: "1", price: "" }])}><Plus aria-hidden="true" /> Add line</Button>
            <p className="text-lg font-semibold tabular-nums">Total {money(Math.round(total))}</p>
          </div>
        </div>
        <Field label="Valid until" name="validUntil" type="date" max="2100-12-31" value={until} onChange={(event) => setUntil(event.target.value)} className="max-w-44" />
        <div className="grid gap-2">
          <Label htmlFor="quote-note">Note for the customer (optional)</Label>
          <Textarea id="quote-note" maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} className="min-h-20" />
        </div>
        {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">{problem}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={sending}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} {lead.unsubscribedAt ? "Save quote" : "Send quote"}</Button>
        </div>
      </form>
    </>
  );
}
