"use client";

import { LoaderCircle, Settings2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useSend } from "@/components/dashboard/use-send";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TIME_ZONES } from "@/lib/constants";
import type { BookingSettingsInput } from "@/lib/validation";

const DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]] as const;
const hour = (n: number) => `${n % 12 || 12}:00 ${n % 24 < 12 ? "AM" : "PM"}`;
const range = (from: number, to: number) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [String(from + i), hour(from + i)]));

export function BookingSettings({ settings }: { settings: BookingSettingsInput }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}><Settings2 aria-hidden="true" /> Booking hours</Button>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-lg">{open && <Form settings={settings} onClose={() => setOpen(false)} />}</DialogContent></Dialog>
    </>
  );
}

function Form({ settings, onClose }: { settings: BookingSettingsInput; onClose: () => void }) {
  const { send, sending } = useSend();
  const [draft, setDraft] = useState(settings);
  const [problem, setProblem] = useState("");
  const set = (change: Partial<BookingSettingsInput>) => setDraft({ ...draft, ...change });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const answer = await send("PATCH", "/api/bookings/settings", draft);
    if (!answer.ok) return setProblem(Object.values(answer.fields ?? {})[0] ?? answer.error);
    toast.success("The booking hours are saved.");
    onClose();
  }
  return (
    <>
      <DialogHeader title="Booking hours" description="When leads can book a call. Calls that are already booked stay." />
      <form onSubmit={submit} className="grid gap-5" aria-label="Booking hours">
        <label className="flex items-center gap-3 font-medium"><input type="checkbox" checked={draft.enabled} onChange={(event) => set({ enabled: event.target.checked })} className="size-4 accent-primary" /> Leads can book calls online</label>
        <fieldset className="grid gap-2">
          <legend className="mb-2 font-medium">Days</legend>
          <div className="flex flex-wrap gap-2">
            {DAYS.map(([day, name]) => (
              <label key={day} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 has-checked:border-primary has-checked:bg-accent">
                <input type="checkbox" checked={draft.days.includes(day)} onChange={(event) => set({ days: event.target.checked ? [...draft.days, day] : draft.days.filter((d) => d !== day) })} className="size-4 accent-primary" /> {name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <Choice label="From" value={draft.fromHour} options={range(0, 23)} onChange={(v) => set({ fromHour: Number(v) })} />
          <Choice label="To" value={draft.toHour} options={range(1, 24)} onChange={(v) => set({ toHour: Number(v) })} />
          <Choice label="Length of a call" value={draft.minutes} options={{ 15: "15 minutes", 30: "30 minutes", 45: "45 minutes", 60: "60 minutes" }} onChange={(v) => set({ minutes: Number(v) as BookingSettingsInput["minutes"] })} />
          <Choice label="Time zone" value={draft.timeZone} options={TIME_ZONES} onChange={(timeZone) => set({ timeZone })} />
        </div>
        {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">{problem}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={sending}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} Save hours</Button>
        </div>
      </form>
    </>
  );
}

export function Choice({ label, value, options, onChange }: { label: string; value: string | number | undefined; options: Record<string, string>; onChange: (value: string) => void }) {
  return (
    <div className="grid min-w-0 gap-2">
      <span aria-hidden="true" className="font-medium">{label}</span>
      <Select value={value === undefined ? undefined : String(value)} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="w-full"><SelectValue placeholder="Choose" /></SelectTrigger>
        <SelectContent position="popper" className="max-h-72">{Object.entries(options).map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}
