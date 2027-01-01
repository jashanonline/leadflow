"use client";

import { ArrowDown, ArrowUp, Download, Plus, Upload } from "lucide-react";
import { useCallback, useState } from "react";
import { OwnerFilter } from "@/components/dashboard/board-view";
import { BulkBar } from "@/components/dashboard/bulk-bar";
import { FollowUpDay } from "@/components/dashboard/follow-up";
import { ImportDialog } from "@/components/dashboard/import-dialog";
import { LeadDetails } from "@/components/dashboard/lead-details";
import { LeadForm } from "@/components/dashboard/lead-form";
import { Filter, Pages, SearchBox } from "@/components/dashboard/list-controls";
import { LocalTime } from "@/components/dashboard/local-time";
import { ScoreLabel } from "@/components/dashboard/score";
import { StatusSelect } from "@/components/dashboard/status-select";
import { useQuery } from "@/components/dashboard/use-query";
import { Tags } from "@/components/dashboard/value-and-tags";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money, STATUS_LABELS } from "@/lib/constants";
import type { LeadRow } from "@/lib/leads";
import type { Owner } from "@/lib/team";
import type { LeadQuery } from "@/lib/validation";
import { cn } from "@/lib/utils";

type Props = { leads: LeadRow[]; total: number; page: number; pages: number; pageSize: number; query: LeadQuery; owners: Owner[]; isAdmin: boolean; userName: string; tags: string[]; openId: string | null };

export function LeadsView({ leads, query, owners, isAdmin, userName, tags, openId, ...info }: Props) {
  const { change, pending } = useQuery();
  const [open, setOpen] = useState(openId);
  const [dialog, setDialog] = useState<"add" | "import" | null>(null);
  const [marked, setMarked] = useState<string[]>([]);
  // Only what is on the page counts, so nobody changes a lead they can not see.
  const selected = leads.filter((lead) => marked.includes(lead.id)).map((lead) => lead.id);
  const toggle = (id: string) => setMarked(selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id]);
  const close = useCallback(() => {
    setOpen(null);
    if (openId) change({ lead: undefined });
  }, [openId, change]);
  const oldest = query.sort === "oldest";
  const sort = () => change({ sort: oldest ? undefined : "oldest" });
  const SortIcon = oldest ? ArrowUp : ArrowDown;
  const filtered = Boolean(query.q || query.status || query.owner || query.tag);
  const filters = new URLSearchParams(Object.entries({ q: query.q, status: query.status, owner: query.owner, tag: query.tag }).filter((entry): entry is [string, string] => Boolean(entry[1])));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={query.q} label="Search leads" placeholder="Name, email or phone" change={change} />
        <Filter name="status" label="Filter by status" all="All statuses" options={STATUS_LABELS} value={query.status} change={change} />
        <OwnerFilter owners={owners} value={query.owner} change={change} />
        {(tags.length > 0 || query.tag) && <Filter name="tag" label="Filter by tag" all="All tags" options={Object.fromEntries([...new Set([...tags, ...(query.tag ? [query.tag] : [])])].map((tag) => [tag, tag]))} value={query.tag} change={change} />}
        <Button variant="outline" onClick={sort} className="md:hidden">{oldest ? "Oldest first" : "Newest first"} <SortIcon aria-hidden="true" /></Button>
        <div className="flex flex-wrap gap-3 xl:ml-auto">
          <Button variant="outline" onClick={() => setDialog("import")}><Upload aria-hidden="true" /> Import</Button>
          <Button variant="outline" asChild title="Download the leads that match the filters">
            <a href={`/api/leads/export?${filters}`} download><Download aria-hidden="true" /> Export CSV</a>
          </Button>
          <Button onClick={() => setDialog("add")}><Plus aria-hidden="true" /> Add lead</Button>
        </div>
      </div>
      {selected.length > 0 && <BulkBar ids={selected} owners={owners} isAdmin={isAdmin} onDone={() => setMarked([])} />}
      <section aria-label="Leads" aria-busy={pending} className={cn("overflow-hidden rounded-xl border bg-card shadow-sm transition-opacity", pending && "opacity-60")}>
        {leads.length === 0 ? (
          <div className="grid justify-items-center gap-4 px-6 py-16 text-center">
            <p className="text-lg font-medium">{filtered ? "No leads match" : "No leads yet"}</p>
            <p className="text-muted-foreground">{filtered ? "Try another word or filter." : "Add a lead, or sign up on the homepage to see the first one here."}</p>
            {filtered && <Button variant="outline" onClick={() => change({ q: undefined, status: undefined, owner: undefined, tag: undefined })}>Show all leads</Button>}
          </div>
        ) : (
          <>
            <Table className="hidden md:table">
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60 [&_th]:text-muted-foreground">
                  <TableHead className="w-10 pl-5"><input type="checkbox" aria-label="Select all leads on this page" checked={selected.length === leads.length} ref={(box) => { if (box) box.indeterminate = selected.length > 0 && selected.length < leads.length; }} onChange={() => setMarked(selected.length === leads.length ? [] : leads.map((lead) => lead.id))} className="block size-4 accent-primary" /></TableHead>
                  <TableHead>Lead Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Score</TableHead>
                  <TableHead className="hidden text-right lg:table-cell">Value</TableHead>
                  <TableHead className="hidden xl:table-cell">Owner</TableHead>
                  <TableHead aria-sort={oldest ? "ascending" : "descending"}>
                    <Button variant="ghost" size="sm" onClick={sort} className="-ml-2.5 text-sm">Signup Date <SortIcon aria-hidden="true" /></Button>
                  </TableHead>
                  <TableHead className="hidden 2xl:table-cell">Last Updated</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead.id} data-state={selected.includes(lead.id) ? "selected" : undefined}>
                    <TableCell className="pl-5"><input type="checkbox" aria-label={`Select ${lead.name}`} checked={selected.includes(lead.id)} onChange={() => toggle(lead.id)} className="block size-4 accent-primary" /></TableCell>
                    <TableCell className="max-w-64 py-3">
                      <span className="block truncate font-medium">{lead.name}</span>
                      <span className="block truncate text-muted-foreground">{lead.email}</span>
                      <Tags saved={lead.tags} className="mt-1.5" />
                    </TableCell>
                    <TableCell>
                      {lead.phone}
                      <FollowUpDay lead={lead} className="flex" />
                    </TableCell>
                    <TableCell><StatusSelect lead={lead} /></TableCell>
                    <TableCell className="hidden lg:table-cell"><ScoreLabel score={lead.score} /></TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">{lead.value === null ? <span className="text-muted-foreground">Not set</span> : money(lead.value)}</TableCell>
                    <TableCell className="hidden max-w-36 truncate xl:table-cell">{lead.owner?.name ?? <span className="text-muted-foreground">No owner</span>}</TableCell>
                    <TableCell><LocalTime value={lead.createdAt} format="day" /></TableCell>
                    <TableCell className="hidden 2xl:table-cell"><LocalTime value={lead.updatedAt} /></TableCell>
                    <TableCell className="pr-5 text-right"><Button variant="outline" size="sm" aria-label={`View details of ${lead.name}`} onClick={() => setOpen(lead.id)}>View</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <ul className="divide-y md:hidden">
              {leads.map((lead) => (
                <li key={lead.id} className="grid gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{lead.name}</p>
                      <p className="truncate text-sm text-muted-foreground">{lead.email}</p>
                    </div>
                    <Button variant="outline" size="sm" aria-label={`View details of ${lead.name}`} onClick={() => setOpen(lead.id)}>View</Button>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <StatusSelect lead={lead} />
                    <span className="text-muted-foreground">Signed up <LocalTime value={lead.createdAt} format="day" /></span>
                  </div>
                  {(lead.score || lead.value !== null) && <p className="flex justify-between text-sm font-medium"><ScoreLabel score={lead.score} />{lead.value !== null && money(lead.value)}</p>}
                  <FollowUpDay lead={lead} />
                  <Tags saved={lead.tags} />
                </li>
              ))}
            </ul>
            <Pages {...info} noun={info.total === 1 ? "lead" : "leads"} change={change} />
          </>
        )}
      </section>
      <LeadDetails id={open} owners={owners} isAdmin={isAdmin} userName={userName} onClose={close} />
      <LeadForm open={dialog === "add"} onClose={() => setDialog(null)} />
      <ImportDialog open={dialog === "import"} onClose={() => setDialog(null)} />
    </div>
  );
}
