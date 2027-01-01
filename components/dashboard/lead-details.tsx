"use client";

import { LoaderCircle, Mail, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CallSection } from "@/components/dashboard/call-section";
import { Confirm } from "@/components/dashboard/confirm";
import { EmailDialog } from "@/components/dashboard/email-dialog";
import { LeadForm } from "@/components/dashboard/lead-form";
import { LocalTime } from "@/components/dashboard/local-time";
import { QuoteSection } from "@/components/dashboard/quote-section";
import { ScoreLabel } from "@/components/dashboard/score";
import { StatusSelect } from "@/components/dashboard/status-select";
import { useSend } from "@/components/dashboard/use-send";
import { TagEditor, ValueInput } from "@/components/dashboard/value-and-tags";
import { DeliveryBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { EMAIL_TYPE_LABELS, LOST_LABELS, SOURCE_LABELS, type ActivityType, type DeliveryStatus, type EmailType, type LeadSource, type LeadStatus, type LostReason, type QuoteStatus } from "@/lib/constants";
import type { Score } from "@/lib/score";
import type { Owner } from "@/lib/team";

type Details = {
  id: string; name: string; email: string; phone: string; status: LeadStatus; createdAt: string; updatedAt: string;
  value: number | null; tags: string; lostReason: LostReason | null; utmSource: string | null; utmCampaign: string | null; unsubscribedAt: string | null;
  source: LeadSource; owner: Owner | null; followUpOn: string | null; score: Score | null;
  bookings: { id: string; startsAt: string; minutes: number; status: "BOOKED" | "CANCELLED" }[];
  quotes: { id: string; number: number; total: number; status: QuoteStatus; validUntil: string }[];
  activities: { id: string; type: ActivityType; text: string; author: string; createdAt: string }[];
  emails: { id: string; emailType: EmailType; deliveryStatus: DeliveryStatus; scheduledAt: string; sentAt: string | null; errorMessage: string | null; subject: string | null; body: string | null }[];
};
type Props = { id: string | null; owners: Owner[]; isAdmin: boolean; userName: string; onClose: () => void };

export function LeadDetails({ id, onClose, ...props }: Props) {
  return (
    <Sheet open={id !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full! gap-0 overflow-y-auto sm:max-w-lg!">{id && <Content key={id} id={id} onClose={onClose} {...props} />}</SheetContent>
    </Sheet>
  );
}

function Content({ id, owners, isAdmin, userName, onClose }: Props & { id: string }) {
  const router = useRouter();
  const { send, sending } = useSend();
  const [lead, setLead] = useState<Details | null>(null);
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const [dialog, setDialog] = useState<"edit" | "delete" | "email" | null>(null);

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

  async function save(changes: { ownerId?: string | null; followUpOn?: string | null; value?: number | null; tags?: string[]; lostReason?: LostReason | null }, message: string) {
    const answer = await send<Details>("PATCH", `/api/leads/${id}`, changes);
    if (answer.ok) {
      setLead(answer.data);
      toast.success(message);
    } else toast.error(`This was not saved. ${answer.error}`);
    return answer.ok;
  }

  async function addNote(event: React.FormEvent) {
    event.preventDefault();
    const answer = await send<Details>("POST", `/api/leads/${id}/notes`, { text: note });
    if (!answer.ok) return toast.error(`The note was not saved. ${answer.error}`);
    setLead(answer.data);
    setNote("");
  }

  async function remove() {
    const answer = await send("DELETE", `/api/leads/${id}`);
    if (!answer.ok) return toast.error(`The lead was not deleted. ${answer.error}`);
    toast.success(`${lead!.name} is deleted.`);
    onClose();
  }

  return (
    <>
      <SheetHeader className="border-b p-6 pr-14">
        <SheetTitle className="text-xl font-semibold tracking-tight break-words">{lead?.name ?? "Lead details"}</SheetTitle>
        <SheetDescription>{lead ? (lead.source === "WEBSITE" ? "Signed up on the website" : SOURCE_LABELS[lead.source]) : problem ? "Not available" : "Loading"}</SheetDescription>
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
          <div className="grid gap-5">
            <dl className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-y-3.5 [&_dd]:break-words [&_dt]:text-muted-foreground">
              <dt>Status</dt>
              <dd><StatusSelect lead={lead} onSaved={() => load()} /></dd>
              {lead.status === "LOST" && (
                <>
                  <dt>Reason</dt>
                  <dd>
                    <Select value={lead.lostReason ?? "none"} disabled={sending} onValueChange={(value) => save({ lostReason: value === "none" ? null : (value as LostReason) }, "The reason is saved.")}>
                      <SelectTrigger aria-label="Reason" className="w-full max-w-56"><SelectValue /></SelectTrigger>
                      <SelectContent position="popper" align="start">
                        <SelectItem value="none">No reason given</SelectItem>
                        {Object.entries(LOST_LABELS).map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </dd>
                </>
              )}
              {lead.score && (
                <>
                  <dt className="self-start">Score</dt>
                  <dd><ScoreLabel score={lead.score} /><span className="block text-muted-foreground">{lead.score.reasons.join(", ")}</span></dd>
                </>
              )}
              <dt><label htmlFor="lead-value">Value</label></dt>
              <dd><ValueInput key={lead.value} value={lead.value} disabled={sending} save={(value) => save({ value }, value === null ? "The value is removed." : "The value is saved.")} /></dd>
              <dt>Owner</dt>
              <dd>
                <Select value={lead.owner?.id ?? "none"} disabled={sending} onValueChange={(value) => save({ ownerId: value === "none" ? null : value }, "The owner is saved.")}>
                  <SelectTrigger aria-label="Owner" className="w-full max-w-56"><SelectValue /></SelectTrigger>
                  <SelectContent position="popper" align="start">
                    <SelectItem value="none">No owner</SelectItem>
                    {owners.map((owner) => <SelectItem key={owner.id} value={owner.id}>{owner.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </dd>
              <dt><label htmlFor="follow-up">Follow up on</label></dt>
              <dd className="flex gap-2">
                <FollowUpInput key={lead.followUpOn} value={lead.followUpOn} disabled={sending} save={(followUpOn) => save({ followUpOn }, followUpOn ? "The follow-up is planned." : "The follow-up date is removed.")} />
              </dd>
              <dt className="self-start pt-2">Tags</dt>
              <dd><TagEditor saved={lead.tags} disabled={sending} save={(tags) => save({ tags }, "The tags are saved.")} /></dd>
              <dt>Email</dt>
              <dd><a href={`mailto:${lead.email}`} className="font-medium text-primary hover:underline">{lead.email}</a></dd>
              <dt>Phone</dt>
              <dd><a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="font-medium text-primary hover:underline">{lead.phone}</a></dd>
              {(lead.utmSource || lead.utmCampaign) && (
                <>
                  <dt>Came from</dt>
                  <dd>{[lead.utmSource, lead.utmCampaign].filter(Boolean).join(", ")}</dd>
                </>
              )}
              <dt>{lead.source === "WEBSITE" ? "Signed up" : "Added"}</dt>
              <dd><LocalTime value={lead.createdAt} /></dd>
              <dt>Last updated</dt>
              <dd><LocalTime value={lead.updatedAt} /></dd>
            </dl>
            {lead.unsubscribedAt && <p className="rounded-lg bg-amber-100 px-3 py-2 text-amber-950">Unsubscribed on <LocalTime value={lead.unsubscribedAt} format="day" />. This person gets no more emails.</p>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={Boolean(lead.unsubscribedAt)} onClick={() => setDialog("email")}><Mail aria-hidden="true" /> Write email</Button>
              <Button variant="outline" size="sm" onClick={() => setDialog("edit")}><Pencil aria-hidden="true" /> Edit details</Button>
              {isAdmin && <Button variant="ghost" size="sm" className="text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => setDialog("delete")}><Trash2 aria-hidden="true" /> Delete lead</Button>}
            </div>
          </div>

          <CallSection<Details> lead={lead} onSaved={setLead} />
          <QuoteSection<Details> lead={lead} onSaved={setLead} />

          <section>
            <h3 className="mb-3 text-base font-semibold">Notes and history</h3>
            <form onSubmit={addNote} className="grid justify-items-end gap-2">
              <Textarea aria-label="New note" placeholder="What did you talk about?" maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} className="min-h-20" />
              <Button type="submit" size="sm" disabled={sending || !note.trim()}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} Add note</Button>
            </form>
            <ol aria-label="History" className="mt-5 grid gap-5 border-l pl-5">
              {lead.activities.map((entry) => (
                <li key={entry.id} className="relative grid gap-1">
                  <span aria-hidden="true" className={`absolute top-1.5 -left-[1.5625rem] size-2.5 rounded-full ring-4 ring-popover ${entry.type === "NOTE" ? "bg-primary" : "bg-slate-300"}`} />
                  <p className={entry.type === "NOTE" ? "rounded-lg bg-muted px-3 py-2 break-words whitespace-pre-wrap" : "break-words"}>{entry.text}</p>
                  <p className="text-muted-foreground">{entry.author}, <LocalTime value={entry.createdAt} /></p>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h3 className="mb-3 text-base font-semibold">Emails</h3>
            {lead.emails.length ? (
              <ul className="divide-y rounded-lg border">
                {lead.emails.map((email) => (
                  <li key={email.id} className="grid gap-1 p-4">
                    <p className="flex items-center justify-between font-medium">{EMAIL_TYPE_LABELS[email.emailType]} email <DeliveryBadge status={email.deliveryStatus} /></p>
                    <p className="text-muted-foreground">
                      {email.sentAt ? <>Sent <LocalTime value={email.sentAt} /></> : <>Scheduled for <LocalTime value={email.scheduledAt} /></>}
                    </p>
                    {email.subject && <details><summary className="cursor-pointer">{email.subject}</summary><p className="mt-2 rounded-lg bg-muted px-3 py-2 break-words whitespace-pre-wrap">{email.body}</p></details>}
                    {email.errorMessage && <p>{email.errorMessage}</p>}
                    {email.emailType === "REMINDER" && email.deliveryStatus === "PENDING" && lead.status !== "NEW" && <p>This will be skipped, because the lead is no longer New.</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No emails for this lead.</p>
            )}
          </section>
          <EmailDialog<Details> open={dialog === "email"} lead={lead} userName={userName} onClose={() => setDialog(null)} onSent={setLead} />
          <LeadForm open={dialog === "edit"} lead={lead} onClose={() => setDialog(null)} onSaved={() => load()} />
          <Confirm open={dialog === "delete"} title={`Delete ${lead.name}?`} description="The lead, its notes and its email records are removed for good." action="Delete lead" busy={sending} onConfirm={remove} onClose={() => setDialog(null)} />
        </div>
      )}
    </>
  );
}

/** Typing a date passes through unfinished years, so it is saved only on request. */
function FollowUpInput({ value, disabled, save }: { value: string | null; disabled: boolean; save: (day: string | null) => void }) {
  const [day, setDay] = useState(value ?? "");
  return (
    <>
      <Input id="follow-up" type="date" max="2100-12-31" value={day} disabled={disabled} onChange={(event) => setDay(event.target.value)} className="max-w-44" />
      {day !== (value ?? "") ? (
        <Button disabled={disabled} onClick={() => save(day || null)}>Save</Button>
      ) : (
        value && <Button variant="ghost" disabled={disabled} onClick={() => save(null)}>Clear</Button>
      )}
    </>
  );
}
