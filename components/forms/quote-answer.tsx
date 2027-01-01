"use client";

import { LoaderCircle, Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/forms/field";
import { sendPublic } from "@/components/forms/send-public";
import { Button } from "@/components/ui/button";

export function QuoteAnswer({ token, total }: { token: string; total: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  const [declining, setDeclining] = useState(false);

  async function answer(accept: boolean) {
    if (accept && name.trim().length < 2) return setError("Write your full name to accept.");
    setSending(true);
    setProblem((await sendPublic("POST", "/api/quotes/answer", { token, accept, name })) ?? "");
    setSending(false);
    router.refresh();
  }

  return (
    <form
      noValidate
      aria-label="Answer the quote"
      className="grid gap-4 border-t pt-6 print:hidden"
      onSubmit={(event) => {
        event.preventDefault();
        void answer(true);
      }}
    >
      <Field label="Your full name" name="name" autoComplete="name" maxLength={80} value={name} error={error} onChange={(event) => { setName(event.target.value); setError(""); }} />
      {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{problem}</p>}
      {declining ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="w-full font-medium">Decline this quote?</p>
          <Button type="button" variant="destructive" disabled={sending} onClick={() => answer(false)}>Yes, decline it</Button>
          <Button type="button" variant="outline" onClick={() => setDeclining(false)}>Go back</Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Button type="submit" size="lg" disabled={sending}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} Accept for {total}</Button>
          <Button type="button" size="lg" variant="outline" onClick={() => setDeclining(true)}>Decline</Button>
        </div>
      )}
      <p className="text-sm text-muted-foreground">This is a demo. Accepting does not charge any money.</p>
    </form>
  );
}

export const PrintButton = () => <Button type="button" variant="outline" size="sm" className="print:hidden" onClick={() => window.print()}><Printer aria-hidden="true" /> Print or save as PDF</Button>;
