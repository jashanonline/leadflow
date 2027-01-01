"use client";

import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Confirm } from "@/components/dashboard/confirm";
import { useSend } from "@/components/dashboard/use-send";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUS_LABELS } from "@/lib/constants";
import type { Owner } from "@/lib/team";

type Props = { ids: string[]; owners: Owner[]; isAdmin: boolean; onDone: () => void };

/** One change for all selected leads. */
export function BulkBar({ ids, owners, isAdmin, onDone }: Props) {
  const { send, sending } = useSend();
  const [tag, setTag] = useState("");
  const [deleting, setDeleting] = useState(false);
  const leads = ids.length === 1 ? "1 lead" : `${ids.length} leads`;

  async function apply(change: { status?: string; ownerId?: string | null; addTag?: string }) {
    const answer = await send("PATCH", "/api/leads/bulk", { ids, ...change });
    if (!answer.ok) return toast.error(`Nothing was changed. ${answer.error}`);
    toast.success(`${leads} changed.`);
    onDone();
  }
  async function remove() {
    const answer = await send("DELETE", "/api/leads/bulk", { ids });
    if (!answer.ok) return toast.error(`Nothing was deleted. ${answer.error}`);
    toast.success(`${leads} deleted.`);
    onDone();
  }

  return (
    <div role="group" aria-label="Selected leads" className="sticky top-18 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-primary bg-accent px-4 py-3 text-sm shadow-md">
      <p className="font-medium">{leads} selected</p>
      <Select value="" disabled={sending} onValueChange={(status) => apply({ status })}>
        <SelectTrigger aria-label="Change status" className="w-40 bg-card"><SelectValue placeholder="Change status" /></SelectTrigger>
        <SelectContent position="popper">{Object.entries(STATUS_LABELS).map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
      </Select>
      <Select value="" disabled={sending} onValueChange={(id) => apply({ ownerId: id === "none" ? null : id })}>
        <SelectTrigger aria-label="Choose owner" className="w-40 bg-card"><SelectValue placeholder="Choose owner" /></SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value="none">No owner</SelectItem>
          {owners.map((owner) => <SelectItem key={owner.id} value={owner.id}>{owner.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (tag.trim()) void apply({ addTag: tag }); }}>
        <Input aria-label="Tag for the selected leads" placeholder="Add a tag" maxLength={24} value={tag} onChange={(event) => setTag(event.target.value)} className="w-32 bg-card" />
        {tag.trim() && <Button type="submit" disabled={sending}>Add</Button>}
      </form>
      {isAdmin && <Button variant="ghost" disabled={sending} className="text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => setDeleting(true)}><Trash2 aria-hidden="true" /> Delete</Button>}
      <Button variant="ghost" className="ml-auto" onClick={onDone}><X aria-hidden="true" /> Clear selection</Button>
      <Confirm open={deleting} title={`Delete ${leads}?`} description="The leads, their notes and their email records are removed for good." action={`Delete ${leads}`} busy={sending} onConfirm={remove} onClose={() => setDeleting(false)} />
    </div>
  );
}
