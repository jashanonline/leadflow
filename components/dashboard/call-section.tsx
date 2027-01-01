"use client";

import { CalendarPlus, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Confirm } from "@/components/dashboard/confirm";
import { LocalTime } from "@/components/dashboard/local-time";
import { useSend } from "@/components/dashboard/use-send";
import { SlotPicker } from "@/components/slot-picker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

type Call = { id: string; startsAt: string; minutes: number; status: "BOOKED" | "CANCELLED" };
type Props<T> = { lead: { id: string; name: string; bookings: Call[] }; onSaved: (lead: T) => void };

export function CallSection<T>({ lead, onSaved }: Props<T>) {
  const { send, sending } = useSend();
  const [dialog, setDialog] = useState<"book" | "cancel" | null>(null);
  const [now] = useState(Date.now);
  const coming = lead.bookings.find((call) => call.status === "BOOKED" && Date.parse(call.startsAt) > now);
  const past = lead.bookings.filter((call) => call.status === "BOOKED" && Date.parse(call.startsAt) <= now);

  async function cancel() {
    const answer = await send<T>("DELETE", `/api/leads/${lead.id}/bookings`);
    if (!answer.ok) return toast.error(`The call was not cancelled. ${answer.error}`);
    toast.success("The call is cancelled. Please tell the lead.");
    onSaved(answer.data);
    setDialog(null);
  }
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">Call</h3>
        <div className="flex gap-2">
          {coming && <Button variant="ghost" size="sm" onClick={() => setDialog("cancel")}>Cancel call</Button>}
          <Button variant="outline" size="sm" onClick={() => setDialog("book")}><CalendarPlus aria-hidden="true" /> {coming ? "Move call" : "Book a call"}</Button>
        </div>
      </div>
      {coming ? <p className="rounded-lg bg-accent px-3 py-2 font-medium"><LocalTime value={coming.startsAt} />, {coming.minutes} minutes</p> : <p className="text-muted-foreground">No call is booked.</p>}
      {past.length > 0 && <p className="mt-2 text-muted-foreground">Last call: <LocalTime value={past[0].startsAt} /></p>}
      <Dialog open={dialog === "book"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-xl">{dialog === "book" && <Book<T> lead={lead} moving={Boolean(coming)} onSaved={onSaved} onClose={() => setDialog(null)} />}</DialogContent>
      </Dialog>
      <Confirm open={dialog === "cancel"} title="Cancel this call?" description={`${lead.name} gets no email about it, so please tell them.`} action="Cancel the call" busy={sending} onConfirm={cancel} onClose={() => setDialog(null)} />
    </section>
  );
}

function Book<T>({ lead, moving, onSaved, onClose }: Props<T> & { moving: boolean; onClose: () => void }) {
  const { send, sending } = useSend();
  const [data, setData] = useState<{ slots: string[]; timeZone: string; enabled: boolean } | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [round, setRound] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/slots", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then(setData)
      .catch(() => !controller.signal.aborted && setProblem("The free times could not be loaded. Close this window and try again."));
    return () => controller.abort();
  }, [round]);

  async function save() {
    const answer = await send<T>("POST", `/api/leads/${lead.id}/bookings`, { startsAt: slot });
    if (answer.ok) {
      toast.success(moving ? "The call is moved." : "The call is booked.");
      onSaved(answer.data);
      onClose();
    } else {
      setProblem(answer.error);
      setSlot(null);
      setRound(round + 1);
    }
  }
  return (
    <>
      <DialogHeader title={moving ? "Move the call" : "Book a call"} description={`${lead.name} gets an email with the time, and a reminder 1 hour before.`} />
      {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">{problem}</p>}
      {data ? (
        data.enabled ? (
          <>
            <p className="text-muted-foreground">Times in {data.timeZone.replaceAll("_", " ")}, as set in the calendar</p>
            <SlotPicker slots={data.slots} timeZone={data.timeZone} value={slot} onChange={setSlot} />
          </>
        ) : <p>Booking is switched off. An admin can switch it on in the calendar.</p>
      ) : !problem && <Skeleton className="h-64" />}
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Close</Button>
        <Button disabled={!slot || sending} onClick={save}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} {moving ? "Move call" : "Book call"}</Button>
      </div>
    </>
  );
}
