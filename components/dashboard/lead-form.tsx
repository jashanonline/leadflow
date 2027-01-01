"use client";

import { LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useSend } from "@/components/dashboard/use-send";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { fieldErrors, leadSchema, type FieldErrors } from "@/lib/validation";

type Props = { open: boolean; onClose: () => void; onSaved?: () => void; lead?: { id: string; name: string; email: string; phone: string } };

/** Adds a lead, or changes the contact details of an existing one. */
export function LeadForm({ open, onClose, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader title={props.lead ? "Edit contact details" : "Add a lead"} description={props.lead ? "The change is written into the history." : "For someone who called, wrote or came by."} />
        <Content onClose={onClose} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function Content({ lead, onClose, onSaved }: Omit<Props, "open">) {
  const { send, sending } = useSend();
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState("");

  function showErrors(next: FieldErrors) {
    setErrors(next);
    const first = ["name", "email", "phone"].find((field) => next[field]);
    if (first) form.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setProblem("");
    const data = new FormData(event.currentTarget);
    const parsed = leadSchema.safeParse(Object.fromEntries(data));
    if (!parsed.success) return showErrors(fieldErrors(parsed.error));
    setErrors({});
    const answer = lead
      ? await send("PATCH", `/api/leads/${lead.id}`, parsed.data)
      : await send("POST", "/api/leads/manual", { ...parsed.data, sendEmails: data.get("sendEmails") === "on" });
    if (answer.ok) {
      toast.success(lead ? "The details are saved." : `${parsed.data.name} is added.`);
      onSaved?.();
      onClose();
    } else if (answer.fields) showErrors(answer.fields);
    else setProblem(answer.error);
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-4" aria-label={lead ? "Edit contact details" : "Add a lead"}>
      <Field label="Full Name" name="name" autoComplete="off" maxLength={80} defaultValue={lead?.name} error={errors.name} />
      <Field label="Email Address" name="email" type="email" autoComplete="off" maxLength={254} defaultValue={lead?.email} error={errors.email} />
      <Field label="Phone Number" name="phone" type="tel" autoComplete="off" maxLength={30} defaultValue={lead?.phone} error={errors.phone} />
      {!lead && (
        <label className="flex items-start gap-3">
          <input type="checkbox" name="sendEmails" className="mt-0.5 size-4 accent-primary" />
          <span>Send the welcome email now, and a reminder after 24 hours if the lead is still New</span>
        </label>
      )}
      {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">{problem}</p>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={sending}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />}{lead ? "Save changes" : "Add lead"}</Button>
      </div>
    </form>
  );
}
