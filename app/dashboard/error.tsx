"use client";

import { Button } from "@/components/ui/button";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="grid justify-items-start gap-4 rounded-xl border bg-card p-8 shadow-sm">
      <h2 className="text-xl font-semibold tracking-tight">This page could not be loaded</h2>
      <p className="text-muted-foreground">Your leads are safe. Try again, and restart the app if it keeps happening.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
