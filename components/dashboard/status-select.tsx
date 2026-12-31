"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { STATUS_STYLES } from "@/components/status-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LEAD_STATUSES, STATUS_LABELS, type LeadStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Props = { lead: { id: string; name: string; status: LeadStatus }; onSaved?: () => void };

/** A status badge that is also the control to change it. */
export function StatusSelect({ lead, onSaved }: Props) {
  const router = useRouter();
  const [saving, setSaving] = useState<LeadStatus | null>(null);
  const [saved, setSaved] = useState<{ from: LeadStatus; to: LeadStatus } | null>(null);
  // Until the list is read again, show what was just saved.
  const shown = saving ?? (saved && saved.from === lead.status ? saved.to : lead.status);

  async function save(status: LeadStatus) {
    setSaving(status);
    try {
      const response = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (response.status === 401) return router.replace("/login");
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error);
      setSaved({ from: lead.status, to: status });
      toast.success(`${lead.name} is now ${STATUS_LABELS[status]}.`);
      onSaved?.();
      router.refresh();
    } catch (error) {
      const reason = error instanceof Error && !(error instanceof TypeError) ? error.message : "";
      toast.error(`The status of ${lead.name} was not changed. ${reason || "Check your connection and try again."}`);
    } finally {
      setSaving(null);
    }
  }

  return (
    <Select value={shown} disabled={saving !== null} onValueChange={(value) => save(value as LeadStatus)}>
      <SelectTrigger size="sm" aria-label={`Status of ${lead.name}`} className={cn("w-32 rounded-full border-transparent pl-3 font-medium", STATUS_STYLES[shown])}>
        <SelectValue />
        {saving && <LoaderCircle aria-hidden="true" className="ml-auto animate-spin" />}
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        {LEAD_STATUSES.map((status) => <SelectItem key={status} value={status}>{STATUS_LABELS[status]}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
