"use client";

import { ArrowRight, Clock, LoaderCircle, Mail, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Choice } from "@/components/dashboard/booking-settings";
import { Confirm } from "@/components/dashboard/confirm";
import { useSend } from "@/components/dashboard/use-send";
import { Field } from "@/components/forms/field";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import type { AutomationRow } from "@/lib/automations";
import { STATUS_LABELS } from "@/lib/constants";
import type { Template } from "@/lib/templates";
import { cn } from "@/lib/utils";
import type { FieldErrors } from "@/lib/validation";

const wait = (hours: number) => (hours % 24 ? `${hours} ${hours === 1 ? "hour" : "hours"}` : `${hours / 24} ${hours === 24 ? "day" : "days"}`);

export function AutomationsView({ automations, templates, isAdmin }: { automations: AutomationRow[]; templates: Template[]; isAdmin: boolean }) {
  const { send, sending } = useSend();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<AutomationRow | null>(null);

  async function flip(rule: AutomationRow) {
    const answer = await send("PATCH", `/api/automations/${rule.id}`, { active: !rule.active });
    if (!answer.ok) return toast.error(`This was not saved. ${answer.error}`);
    toast.success(rule.active ? `"${rule.name}" is switched off.` : `"${rule.name}" is switched on.`);
  }
  async function remove() {
    const answer = await send("DELETE", `/api/automations/${removing!.id}`);
    if (!answer.ok) return toast.error(`The automation was not deleted. ${answer.error}`);
    toast.success(`"${removing!.name}" is deleted.`);
    setRemoving(null);
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-muted-foreground">Emails that go out by themselves when a lead stays in a status. Each lead gets each one once. {!isAdmin && "Only admins can change them."}</p>
        {isAdmin && templates.length > 0 && <Button onClick={() => setAdding(true)}><Plus aria-hidden="true" /> New automation</Button>}
      </div>
      <ul aria-label="Automations" className="grid gap-4">
        <Rule name="Welcome email" steps={<><StatusBadge status="NEW" /><Step icon={Clock}>Right away</Step><Step icon={Mail}>Welcome email</Step></>} note="Built in, always on" />
        <Rule name="Reminder" steps={<><StatusBadge status="NEW" /><Step icon={Clock}>1 day</Step><Step icon={Mail}>Reminder email</Step></>} note="Built in, always on" />
        {automations.map((rule) => (
          <Rule key={rule.id} name={rule.name} off={!rule.active} note={`${rule.sent} sent`} steps={<><StatusBadge status={rule.status} /><Step icon={Clock}>{wait(rule.delayHours)}</Step><Step icon={Mail}>{rule.template.name}</Step></>}>
            {isAdmin && (
              <>
                <button type="button" role="switch" aria-checked={rule.active} aria-label={`${rule.name} is on`} disabled={sending} onClick={() => flip(rule)} className={cn("relative h-6 w-11 cursor-pointer rounded-full outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50", rule.active ? "bg-primary" : "bg-slate-400")}>
                  <span aria-hidden="true" className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white transition-transform", rule.active && "translate-x-5")} />
                </button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${rule.name}`} title="Delete" className="text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => setRemoving(rule)}><Trash2 /></Button>
              </>
            )}
          </Rule>
        ))}
      </ul>
      {templates.length === 0 && <p className="text-muted-foreground">To add your own, first save a text under <Link href="/dashboard/templates" className="font-medium text-primary hover:underline">Templates</Link>.</p>}
      <Dialog open={adding} onOpenChange={setAdding}><DialogContent className="max-w-lg">{adding && <Form templates={templates} onClose={() => setAdding(false)} />}</DialogContent></Dialog>
      <Confirm open={removing !== null} title={`Delete "${removing?.name ?? ""}"?`} description="No more emails go out from it. Emails that were already sent stay in the history." action="Delete automation" busy={sending} onConfirm={remove} onClose={() => setRemoving(null)} />
    </div>
  );
}

const Step = ({ icon: Icon, children }: { icon: typeof Mail; children: React.ReactNode }) => (
  <><ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" /><span className="inline-flex min-w-0 items-center gap-2 rounded-lg bg-muted px-2.5 py-1"><Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /> {children}</span></>
);

function Rule({ name, steps, note, off, children }: { name: string; steps: React.ReactNode; note: string; off?: boolean; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border bg-card p-5 text-sm shadow-sm">
      <h2 className="min-w-0 basis-52 text-base font-semibold break-words">{name}{off && <span className="block text-sm font-normal text-muted-foreground">Switched off</span>}</h2>
      <div className={cn("flex flex-1 flex-wrap items-center gap-2", off && "opacity-60")}>{steps}</div>
      <span className="text-muted-foreground">{note}</span>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </li>
  );
}

function Form({ templates, onClose }: { templates: Template[]; onClose: () => void }) {
  const { send, sending } = useSend();
  const [name, setName] = useState("");
  const [status, setStatus] = useState("CONTACTED");
  const [days, setDays] = useState("3");
  const [templateId, setTemplateId] = useState<string>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    setErrors({});
    setProblem("");
    const answer = await send("POST", "/api/automations", { name, status, delayHours: days.trim() ? Number(days) * 24 : null, templateId });
    if (answer.ok) {
      toast.success(`"${name}" is switched on.`);
      onClose();
    } else if (answer.fields && Object.keys(answer.fields).length) setErrors(answer.fields);
    else setProblem(answer.error);
  }
  return (
    <>
      <DialogHeader title="New automation" description="It works for leads that reach the status from now on. Imported leads get no automatic emails." />
      <form onSubmit={submit} noValidate aria-label="New automation" className="grid gap-4">
        <Field label="Name" name="name" autoComplete="off" maxLength={60} placeholder="Ask again after 3 days" value={name} error={errors.name} onChange={(event) => setName(event.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Choice label="When a lead stays" value={status} options={STATUS_LABELS} onChange={setStatus} />
          <Field label="For how many days" name="days" type="number" min={1} max={365} value={days} error={errors.delayHours} onChange={(event) => setDays(event.target.value)} />
        </div>
        <div>
          <Choice label="Send this template" value={templateId} options={Object.fromEntries(templates.map((t) => [t.id, t.name]))} onChange={setTemplateId} />
          {errors.templateId && <p role="alert" className="mt-2 text-red-700">{errors.templateId}</p>}
        </div>
        {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">{problem}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={sending}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} Switch on</Button>
        </div>
      </form>
    </>
  );
}
