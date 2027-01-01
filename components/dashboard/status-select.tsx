"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useSend } from "@/components/dashboard/use-send";
import { STATUS_STYLES } from "@/components/status-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LEAD_STATUSES, STATUS_LABELS, type LeadStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Props = { lead: { id: string; name: string; status: LeadStatus }; onSaved?: () => void };

/** A status badge that is also the control to change it. */
export function StatusSelect({ lead, onSaved }: Props) {
  const { send, sending } = useSend();
  const [chosen, setChosen] = useState<{ from: LeadStatus; to: LeadStatus } | null>(null);
  // Until the list is read again, show what was just chosen.
  const shown = chosen && chosen.from === lead.status ? chosen.to : lead.status;

  async function save(status: LeadStatus) {
    setChosen({ from: lead.status, to: status });
    const answer = await send("PATCH", `/api/leads/${lead.id}`, { status });
    if (answer.ok) {
      toast.success(`${lead.name} is now ${STATUS_LABELS[status]}.`);
      onSaved?.();
    } else {
      setChosen(null);
      toast.error(`The status of ${lead.name} was not changed. ${answer.error}`);
    }
  }

  return (
    <Select value={shown} disabled={sending} onValueChange={(value) => save(value as LeadStatus)}>
      <SelectTrigger size="sm" aria-label={`Status of ${lead.name}`} className={cn("w-32 rounded-full border-transparent pl-3 font-medium", STATUS_STYLES[shown])}>
        <SelectValue />
        {sending && <LoaderCircle aria-hidden="true" className="ml-auto animate-spin" />}
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        {LEAD_STATUSES.map((status) => <SelectItem key={status} value={status}>{STATUS_LABELS[status]}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
