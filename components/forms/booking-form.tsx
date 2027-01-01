"use client";

import { CalendarCheck, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { sendPublic } from "@/components/forms/send-public";
import { SlotPicker } from "@/components/slot-picker";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTimeZone } from "@/components/use-time-zone";

type Props = { token: string; slots: string[]; call: { startsAt: string; minutes: number } | null };

export function BookingForm({ token, slots, call }: Props) {
  const router = useRouter();
  const timeZone = useTimeZone();
  const [slot, setSlot] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const [cancelled, setCancelled] = useState(false);

  async function send(method: "POST" | "DELETE", body: object) {
    setSending(true);
    const answer = await sendPublic(method, "/api/bookings", { token, ...body });
    setSending(false);
    setProblem(answer ?? "");
    setSlot(null);
    setAsking(false);
    if (!answer) {
      setMoving(false);
      setCancelled(method === "DELETE");
    }
    router.refresh();
  }

  if (!timeZone) return <Skeleton className="h-64" />;
  const show = (time: string) => new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(time));
  const alert = problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{problem}</p>;

  if (call && !moving) {
    return (
      <div className="grid justify-items-start gap-5">
        <div role="status" className="flex w-full items-start gap-4 rounded-xl bg-accent p-5">
          <CalendarCheck aria-hidden="true" className="mt-1 size-6 shrink-0 text-primary" />
          <div>
            <p className="text-lg font-semibold">{show(call.startsAt)}</p>
            <p className="text-muted-foreground">{call.minutes} minutes, in your time ({timeZone.replaceAll("_", " ")})</p>
          </div>
        </div>
        <p>Your call is booked. We will call you on the phone number you gave us.</p>
        {alert}
        {asking ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="w-full font-medium">Cancel this call?</p>
            <Button variant="destructive" disabled={sending} onClick={() => send("DELETE", {})}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} Yes, cancel it</Button>
            <Button variant="outline" onClick={() => setAsking(false)}>Keep the call</Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => setMoving(true)}>Choose another time</Button>
            <Button variant="ghost" onClick={() => setAsking(true)}>Cancel the call</Button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      {cancelled && !call && <p role="status" className="rounded-lg bg-accent px-3 py-2">The call is cancelled. You can choose a new time below.</p>}
      <p className="text-muted-foreground">All times are in your own time ({timeZone.replaceAll("_", " ")}).</p>
      <SlotPicker slots={slots} timeZone={timeZone} value={slot} onChange={setSlot} />
      {alert}
      <div className="flex flex-wrap gap-3">
        <Button size="lg" disabled={!slot || sending} onClick={() => send("POST", { startsAt: slot, timeZone })}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} {slot ? `Book ${show(slot)}` : "Choose a time"}</Button>
        {moving && <Button size="lg" variant="outline" onClick={() => setMoving(false)}>Keep the old time</Button>}
      </div>
    </div>
  );
}
