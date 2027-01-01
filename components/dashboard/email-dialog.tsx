"use client";

import { LoaderCircle, Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSend } from "@/components/dashboard/use-send";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { fillTemplate } from "@/lib/fill-template";
import type { Template } from "@/lib/templates";
import type { FieldErrors } from "@/lib/validation";

type Props<T> = { open: boolean; lead: { id: string; name: string; email: string }; userName: string; onClose: () => void; onSent: (lead: T) => void };

export function EmailDialog<T>({ open, onClose, ...props }: Props<T>) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader title={`Email to ${props.lead.name}`} description={`Goes to ${props.lead.email}. Answers come to your own address.`} />
        <Content onClose={onClose} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function Content<T>({ lead, userName, onClose, onSent }: Omit<Props<T>, "open">) {
  const { send, sending } = useSend();
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/templates", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: { templates: Template[] }) => setTemplates(data.templates))
      // An email can be written without a template too.
      .catch(() => !controller.signal.aborted && setTemplates([]));
    return () => controller.abort();
  }, []);

  function choose(id: string) {
    const template = templates?.find((t) => t.id === id);
    if (!template) return;
    setSubject(fillTemplate(template.subject, lead.name, userName));
    setBody(fillTemplate(template.body, lead.name, userName));
    setErrors({});
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    setErrors({});
    setProblem("");
    const answer = await send<T>("POST", `/api/leads/${lead.id}/emails`, { subject, body });
    if (answer.ok) {
      toast.success(`The email to ${lead.name} is on its way.`);
      onSent(answer.data);
      onClose();
    } else if (answer.fields && Object.keys(answer.fields).length) setErrors(answer.fields);
    else setProblem(answer.error);
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4" aria-label="Write an email">
      {templates?.length ? (
        <div className="grid gap-2">
          <span id="template-label" className="font-medium">Template</span>
          <Select onValueChange={choose}>
            <SelectTrigger aria-labelledby="template-label" className="w-full"><SelectValue placeholder="Start from a template" /></SelectTrigger>
            <SelectContent position="popper">{templates.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      ) : (
        templates && <p className="text-muted-foreground">Save texts you use often under <Link href="/dashboard/templates" className="font-medium text-primary hover:underline">Templates</Link>.</p>
      )}
      <Field label="Subject" name="subject" autoComplete="off" maxLength={150} value={subject} onChange={(event) => setSubject(event.target.value)} error={errors.subject} />
      <div className="grid gap-2">
        <Label htmlFor="email-body">Message</Label>
        <Textarea id="email-body" maxLength={5000} value={body} aria-invalid={Boolean(errors.body)} aria-describedby={errors.body ? "email-body-error" : undefined} onChange={(event) => setBody(event.target.value)} className="min-h-56" />
        {errors.body && <p id="email-body-error" className="text-red-700">{errors.body}</p>}
      </div>
      {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">{problem}</p>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={sending}>{sending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Send aria-hidden="true" />} Send email</Button>
      </div>
    </form>
  );
}
