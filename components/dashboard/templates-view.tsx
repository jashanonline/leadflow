"use client";

import { LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Confirm } from "@/components/dashboard/confirm";
import { useSend } from "@/components/dashboard/use-send";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PLACEHOLDERS } from "@/lib/fill-template";
import type { Template } from "@/lib/templates";
import type { FieldErrors } from "@/lib/validation";

type Open = { kind: "edit"; template?: Template } | { kind: "delete"; template: Template } | null;

export function TemplatesView({ templates }: { templates: Template[] }) {
  const { send, sending } = useSend();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);

  async function remove(template: Template) {
    const answer = await send("DELETE", `/api/templates/${template.id}`);
    if (!answer.ok) return toast.error(`The template was not deleted. ${answer.error}`);
    toast.success(`"${template.name}" is deleted.`);
    close();
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-muted-foreground">Texts for emails you write often. Open a lead and choose &quot;Write email&quot; to use one.</p>
        <Button onClick={() => setOpen({ kind: "edit" })}><Plus aria-hidden="true" /> New template</Button>
      </div>
      {templates.length ? (
        <ul aria-label="Templates" className="grid gap-4 lg:grid-cols-2">
          {templates.map((template) => (
            <li key={template.id} className="flex min-w-0 flex-col rounded-xl border bg-card p-5 text-sm shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 text-base font-semibold break-words">{template.name}</h2>
                <div className="-mt-1 -mr-2 flex">
                  <Button variant="ghost" size="icon" aria-label={`Edit ${template.name}`} title="Edit" onClick={() => setOpen({ kind: "edit", template })}><Pencil /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${template.name}`} title="Delete" className="text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => setOpen({ kind: "delete", template })}><Trash2 /></Button>
                </div>
              </div>
              <p className="mt-2 font-medium break-words">{template.subject}</p>
              <p className="mt-1 line-clamp-5 leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">{template.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-center gap-2 rounded-xl border bg-card px-6 py-16 text-center shadow-sm">
          <p className="text-lg font-medium">No templates yet</p>
          <p className="text-muted-foreground">Save your first one, for example the text you send after a call.</p>
        </div>
      )}
      <Dialog open={open?.kind === "edit"} onOpenChange={(next) => !next && close()}>
        <DialogContent className="max-w-xl">{open?.kind === "edit" && <TemplateForm template={open.template} onClose={close} />}</DialogContent>
      </Dialog>
      <Confirm open={open?.kind === "delete"} title={open?.kind === "delete" ? `Delete "${open.template.name}"?` : "Delete"} description="Emails that were already sent stay in the history." action="Delete template" busy={sending} onConfirm={() => open?.kind === "delete" && remove(open.template)} onClose={close} />
    </div>
  );
}

function TemplateForm({ template, onClose }: { template?: Template; onClose: () => void }) {
  const { send, sending } = useSend();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setErrors({});
    setProblem("");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const answer = template ? await send("PATCH", `/api/templates/${template.id}`, data) : await send("POST", "/api/templates", data);
    if (answer.ok) {
      toast.success(`"${data.name}" is saved.`);
      onClose();
    } else if (answer.fields && Object.keys(answer.fields).length) setErrors(answer.fields);
    else setProblem(answer.error);
  }
  return (
    <>
      <DialogHeader title={template ? "Edit template" : "New template"} description={<>{Object.entries(PLACEHOLDERS).map(([code, text]) => <span key={code} className="mr-4 inline-block"><code className="rounded bg-muted px-1 py-0.5 text-foreground">{code}</code> {text}</span>)}</>} />
      <form onSubmit={submit} noValidate className="grid gap-4" aria-label={template ? "Edit template" : "New template"}>
        <Field label="Template name" name="name" autoComplete="off" maxLength={60} defaultValue={template?.name} error={errors.name} />
        <Field label="Subject" name="subject" autoComplete="off" maxLength={150} defaultValue={template?.subject} error={errors.subject} />
        <div className="grid gap-2">
          <Label htmlFor="template-body">Message</Label>
          <Textarea id="template-body" name="body" maxLength={5000} defaultValue={template?.body} aria-invalid={Boolean(errors.body)} aria-describedby={errors.body ? "template-body-error" : undefined} className="min-h-48" />
          {errors.body && <p id="template-body-error" className="text-red-700">{errors.body}</p>}
        </div>
        {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">{problem}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={sending}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} Save template</Button>
        </div>
      </form>
    </>
  );
}
