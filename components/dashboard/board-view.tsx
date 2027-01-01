"use client";

import { useState } from "react";
import { toast } from "sonner";
import { FollowUpDay } from "@/components/dashboard/follow-up";
import { LeadDetails } from "@/components/dashboard/lead-details";
import { Filter, SearchBox } from "@/components/dashboard/list-controls";
import { ScoreLabel } from "@/components/dashboard/score";
import { StatusSelect } from "@/components/dashboard/status-select";
import { Tags } from "@/components/dashboard/value-and-tags";
import { useQuery } from "@/components/dashboard/use-query";
import { useSend } from "@/components/dashboard/use-send";
import { StatusBadge } from "@/components/status-badge";
import { money, STATUS_LABELS, type LeadStatus } from "@/lib/constants";
import type { Board, LeadRow } from "@/lib/leads";
import type { Owner } from "@/lib/team";
import type { LeadQuery } from "@/lib/validation";
import { cn } from "@/lib/utils";

type Props = { board: Board; owners: Owner[]; isAdmin: boolean; userName: string; query: LeadQuery };
type Move = { lead: LeadRow; to: LeadStatus };

export function BoardView({ board, owners, isAdmin, userName, query }: Props) {
  const { change, pending } = useQuery();
  const { send } = useSend();
  const [open, setOpen] = useState<string | null>(null);
  const [dragged, setDragged] = useState<LeadRow | null>(null);
  const [over, setOver] = useState<LeadStatus | null>(null);
  const [move, setMove] = useState<Move | null>(null);

  // A dropped card stays in its new column until the board is read again.
  const moving = move && board.some((c) => c.status === move.lead.status && c.leads.some((l) => l.id === move.lead.id)) ? move : null;
  const columns = board.map((column) => {
    if (!moving) return column;
    if (column.status === moving.lead.status) return { ...column, total: column.total - 1, value: column.value - (moving.lead.value ?? 0), leads: column.leads.filter((l) => l.id !== moving.lead.id) };
    if (column.status === moving.to) return { ...column, total: column.total + 1, value: column.value + (moving.lead.value ?? 0), leads: [{ ...moving.lead, status: moving.to }, ...column.leads] };
    return column;
  });

  async function drop(to: LeadStatus) {
    const lead = dragged;
    setDragged(null);
    setOver(null);
    if (!lead || lead.status === to || moving) return;
    setMove({ lead, to });
    const answer = await send("PATCH", `/api/leads/${lead.id}`, { status: to });
    if (answer.ok) return toast.success(`${lead.name} is now ${STATUS_LABELS[to]}.`);
    setMove(null);
    toast.error(`The status of ${lead.name} was not changed. ${answer.error}`);
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={query.q} label="Search leads" placeholder="Name, email or phone" change={change} />
        <OwnerFilter owners={owners} value={query.owner} change={change} />
        <p className="text-sm text-muted-foreground max-lg:hidden">Drag a card to another column to change its status.</p>
      </div>
      <div aria-busy={pending} className={cn("grid items-start gap-4 transition-opacity md:grid-cols-2 xl:grid-cols-4", pending && "opacity-60")}>
        {columns.map(({ status, total, value, leads }) => (
          <section
            key={status}
            aria-label={STATUS_LABELS[status]}
            onDragOver={(event) => {
              if (!dragged) return;
              event.preventDefault();
              setOver(status);
            }}
            onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setOver(null)}
            onDrop={(event) => {
              event.preventDefault();
              void drop(status);
            }}
            className={cn("min-w-0 rounded-xl border bg-muted/70 transition-colors", over === status && dragged?.status !== status && "border-primary bg-accent")}
          >
            <h2 className="flex items-center justify-between px-4 py-3"><StatusBadge status={status} /> <span className="text-sm font-medium text-muted-foreground">{value > 0 && <span className="mr-2 text-foreground">{money(value)}</span>}{total}</span></h2>
            <ul className="grid max-h-[65vh] min-h-24 content-start gap-3 overflow-y-auto px-3 pb-3">
              {leads.map((lead) => (
                <li
                  key={lead.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", lead.name);
                    setDragged(lead);
                  }}
                  onDragEnd={() => {
                    setDragged(null);
                    setOver(null);
                  }}
                  className={cn("grid min-w-0 gap-3 rounded-lg border bg-card p-4 text-sm shadow-sm lg:cursor-grab", dragged?.id === lead.id && "opacity-50")}
                >
                  <div className="min-w-0">
                    <button type="button" onClick={() => setOpen(lead.id)} className="block max-w-full cursor-pointer truncate rounded text-left text-base font-medium outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50">{lead.name}</button>
                    <p className="flex justify-between gap-2 text-muted-foreground"><span className="truncate">{lead.phone}</span>{lead.value !== null && <span className="font-medium text-foreground">{money(lead.value)}</span>}</p>
                  </div>
                  <Tags saved={lead.tags} />
                  {(lead.score || lead.followUpOn) && <div className="flex flex-wrap justify-between gap-2 empty:hidden"><ScoreLabel score={lead.score} /><FollowUpDay lead={lead} /></div>}
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <StatusSelect lead={lead} />
                    <span className="max-w-full truncate text-muted-foreground">{lead.owner?.name ?? "No owner"}</span>
                  </div>
                </li>
              ))}
              {total === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No leads</li>}
              {total > leads.length && <li className="py-2 text-center text-sm text-muted-foreground">Showing the newest {leads.length}. Search to find the others.</li>}
            </ul>
          </section>
        ))}
      </div>
      <LeadDetails id={open} owners={owners} isAdmin={isAdmin} userName={userName} onClose={() => setOpen(null)} />
    </div>
  );
}

export function OwnerFilter({ owners, value, change }: { owners: Owner[]; value?: string; change: (values: Record<string, string | undefined>) => void }) {
  const options = Object.fromEntries([["me", "My leads"], ["none", "No owner"], ...owners.map((owner) => [owner.id, owner.name])]);
  return <Filter name="owner" label="Filter by owner" all="All owners" options={options} value={value && value in options ? value : undefined} change={change} />;
}
