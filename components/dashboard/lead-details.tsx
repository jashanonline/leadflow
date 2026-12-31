"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { LocalTime } from "@/components/dashboard/local-time";
import { StatusSelect } from "@/components/dashboard/status-select";
import { DeliveryBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { EMAIL_TYPE_LABELS, type DeliveryStatus, type EmailType, type LeadStatus } from "@/lib/constants";

type Details = {
  id: string; name: string; email: string; phone: string; status: LeadStatus; createdAt: string; updatedAt: string;
  emails: { id: string; emailType: EmailType; deliveryStatus: DeliveryStatus; scheduledAt: string; sentAt: string | null; errorMessage: string | null }[];
};

export function LeadDetails({ id, onClose }: { id: string | null; onClose: () => void }) {
  return (
    <Sheet open={id !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full! gap-0 overflow-y-auto sm:max-w-md!">{id && <Content key={id} id={id} />}</SheetContent>
    </Sheet>
  );
}

function Content({ id }: { id: string }) {
  const router = useRouter();
  const [lead, setLead] = useState<Details | null>(null);
  const [problem, setProblem] = useState("");

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(`/api/leads/${id}`, { signal });
      if (response.status === 401) return router.replace("/login");
      const body = await response.json();
      if (!response.ok) return setProblem(body.error);
      setProblem("");
      setLead(body);
    } catch {
      if (!signal?.aborted) setProblem("The details could not be loaded. Check your connection and try again.");
    }
  }, [id, router]);

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the state is set after the answer arrives
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <>
      <SheetHeader className="border-b p-6 pr-14">
        <SheetTitle className="text-xl font-semibold tracking-tight">{lead?.name ?? "Lead details"}</SheetTitle>
        <SheetDescription>{lead ? "Contact details, status and emails" : problem ? "Not available" : "Loading"}</SheetDescription>
      </SheetHeader>
      {problem ? (
        <div role="alert" className="grid justify-items-start gap-4 p-6">
          <p>{problem}</p>
          <Button variant="outline" onClick={() => load()}>Try again</Button>
        </div>
      ) : !lead ? (
        <div className="grid gap-4 p-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-8" />)}</div>
      ) : (
        <div className="grid gap-8 p-6">
          <dl className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-y-3.5 [&_dd]:break-words [&_dt]:text-muted-foreground">
            <dt>Status</dt>
            <dd><StatusSelect lead={lead} onSaved={() => load()} /></dd>
            <dt>Email</dt>
            <dd><a href={`mailto:${lead.email}`} className="font-medium text-primary hover:underline">{lead.email}</a></dd>
            <dt>Phone</dt>
            <dd><a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="font-medium text-primary hover:underline">{lead.phone}</a></dd>
            <dt>Signed up</dt>
            <dd><LocalTime value={lead.createdAt} /></dd>
            <dt>Last updated</dt>
            <dd><LocalTime value={lead.updatedAt} /></dd>
          </dl>
          <section>
            <h3 className="mb-3 text-base font-semibold">Emails</h3>
            <ul className="divide-y rounded-lg border">
              {lead.emails.map((email) => (
                <li key={email.id} className="grid gap-1 p-4">
                  <p className="flex items-center justify-between font-medium">{EMAIL_TYPE_LABELS[email.emailType]} email <DeliveryBadge status={email.deliveryStatus} /></p>
                  <p className="text-muted-foreground">
                    {email.sentAt ? <>Sent <LocalTime value={email.sentAt} /></> : <>Scheduled for <LocalTime value={email.scheduledAt} /></>}
                  </p>
                  {email.errorMessage && <p>{email.errorMessage}</p>}
                  {email.emailType === "REMINDER" && email.deliveryStatus === "PENDING" && lead.status !== "NEW" && <p>This will be skipped, because the lead is no longer New.</p>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
