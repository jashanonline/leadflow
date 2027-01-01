"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/** A button and not only the link, because mail programs open links by themselves to check them. */
export function UnsubscribeForm({ token }: { token: string }) {
  const [state, setState] = useState<"ask" | "sending" | "done">("ask");
  const [problem, setProblem] = useState("");

  async function leave() {
    setState("sending");
    setProblem("");
    try {
      const response = await fetch("/api/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      if (response.ok) return setState("done");
      setProblem((await response.json().catch(() => null))?.error ?? "Something went wrong. Please try again.");
    } catch {
      setProblem("We could not reach the server. Check your connection and try again.");
    }
    setState("ask");
  }

  if (state === "done") return <p role="status" className="text-lg">You are unsubscribed. We will not send you any more emails.</p>;
  return (
    <div className="grid justify-items-start gap-5">
      <p className="text-lg text-muted-foreground">You will get no more emails from LeadFlow at this address.</p>
      {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{problem}</p>}
      <Button size="lg" onClick={leave} disabled={state === "sending"}>{state === "sending" && <LoaderCircle aria-hidden="true" className="animate-spin" />} Unsubscribe</Button>
    </div>
  );
}
