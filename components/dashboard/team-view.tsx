"use client";

import { KeyRound, LoaderCircle, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Confirm } from "@/components/dashboard/confirm";
import { LocalTime } from "@/components/dashboard/local-time";
import { useSend } from "@/components/dashboard/use-send";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/constants";
import type { Member } from "@/lib/team";
import type { FieldErrors } from "@/lib/validation";

type Open = { kind: "add" } | { kind: "password" | "remove"; member: Member } | null;

export function TeamView({ members, userId }: { members: Member[]; userId: string }) {
  const { send, sending } = useSend();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);

  async function changeRole(member: Member, role: Role) {
    const answer = await send("PATCH", `/api/team/${member.id}`, { role });
    if (answer.ok) toast.success(`${member.name} is now ${role === "ADMIN" ? "an admin" : "a member"}.`);
    else toast.error(`The role was not changed. ${answer.error}`);
  }
  async function remove(member: Member) {
    const answer = await send("DELETE", `/api/team/${member.id}`);
    if (!answer.ok) return toast.error(`The account was not removed. ${answer.error}`);
    toast.success(`${member.name} is removed.`);
    close();
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground">Members work with leads. Admins can also delete leads and manage this page.</p>
        <Button onClick={() => setOpen({ kind: "add" })}><UserPlus aria-hidden="true" /> Add team member</Button>
      </div>
      <ul aria-label="Team members" className="divide-y rounded-xl border bg-card text-sm shadow-sm">
        {members.map((member) => {
          const self = member.id === userId;
          const leads = member._count.leads;
          return (
            <li key={member.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-4 sm:px-6">
              <div className="min-w-0 flex-1 basis-56">
                <p className="truncate text-base font-medium">{member.name}{self && " (you)"}</p>
                <p className="truncate text-muted-foreground">{member.email}</p>
              </div>
              <p className="w-20 text-muted-foreground">{leads} {leads === 1 ? "lead" : "leads"}</p>
              <p className="w-36 text-muted-foreground max-lg:hidden">Since <LocalTime value={member.createdAt} format="day" /></p>
              <Select value={member.role} disabled={self || sending} onValueChange={(role) => changeRole(member, role as Role)}>
                <SelectTrigger aria-label={`Role of ${member.name}`} className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent position="popper">{ROLES.map((role) => <SelectItem key={role} value={role}>{ROLE_LABELS[role]}</SelectItem>)}</SelectContent>
              </Select>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" disabled={self} aria-label={`New password for ${member.name}`} title="New password" onClick={() => setOpen({ kind: "password", member })}><KeyRound /></Button>
                <Button variant="ghost" size="icon" disabled={self} aria-label={`Remove ${member.name}`} title="Remove" className="text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => setOpen({ kind: "remove", member })}><Trash2 /></Button>
              </div>
            </li>
          );
        })}
      </ul>
      <Dialog open={open?.kind === "add" || open?.kind === "password"} onOpenChange={(next) => !next && close()}>
        <DialogContent>{open?.kind === "add" ? <MemberForm onClose={close} /> : open?.kind === "password" && <MemberForm member={open.member} onClose={close} />}</DialogContent>
      </Dialog>
      <Confirm
        open={open?.kind === "remove"}
        title={open?.kind === "remove" ? `Remove ${open.member.name}?` : "Remove"}
        description="They lose access at once. Their leads and notes stay, and the leads have no owner until you choose a new one."
        action="Remove account"
        busy={sending}
        onConfirm={() => open?.kind === "remove" && remove(open.member)}
        onClose={close}
      />
    </div>
  );
}

/** A new account, or a new password for an existing one. */
function MemberForm({ member, onClose }: { member?: Member; onClose: () => void }) {
  const { send, sending } = useSend();
  const [role, setRole] = useState<Role>("MEMBER");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setErrors({});
    setProblem("");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const answer = member ? await send("PATCH", `/api/team/${member.id}`, { password: data.password }) : await send("POST", "/api/team", { ...data, role });
    if (answer.ok) {
      toast.success(member ? `${member.name} has a new password.` : `${data.name} can log in now.`);
      onClose();
    } else if (answer.fields) setErrors(answer.fields);
    else setProblem(answer.error);
  }

  return (
    <>
      <DialogHeader title={member ? `New password for ${member.name}` : "Add team member"} description={member ? "They are logged out everywhere and need the new password." : "Give them the password in person. They can change it under My account."} />
      <form onSubmit={submit} noValidate className="grid gap-4" aria-label={member ? "New password" : "Add team member"}>
        {!member && (
          <>
            <Field label="Name" name="name" autoComplete="off" maxLength={80} error={errors.name} />
            <Field label="Email" name="email" type="email" autoComplete="off" maxLength={254} error={errors.email} />
            <div className="grid gap-2">
              <span id="role-label" className="font-medium">Role</span>
              <Select value={role} onValueChange={(value) => setRole(value as Role)}>
                <SelectTrigger aria-labelledby="role-label" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent position="popper">{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </>
        )}
        <Field label="Password (at least 12 characters)" name="password" type="password" autoComplete="new-password" error={errors.password} />
        {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">{problem}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={sending}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />}{member ? "Save password" : "Add member"}</Button>
        </div>
      </form>
    </>
  );
}
