"use client";

import { ArrowDown, ArrowUp, Download, Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { OwnerFilter } from "@/components/dashboard/board-view";
import { FollowUpDay } from "@/components/dashboard/follow-up";
import { LeadDetails } from "@/components/dashboard/lead-details";
import { LeadForm } from "@/components/dashboard/lead-form";
import { Filter, Pages, SearchBox } from "@/components/dashboard/list-controls";
import { LocalTime } from "@/components/dashboard/local-time";
import { StatusSelect } from "@/components/dashboard/status-select";
import { useQuery } from "@/components/dashboard/use-query";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { STATUS_LABELS } from "@/lib/constants";
import type { LeadRow } from "@/lib/leads";
import type { Owner } from "@/lib/team";
import type { LeadQuery } from "@/lib/validation";
import { cn } from "@/lib/utils";

type Props = { leads: LeadRow[]; total: number; page: number; pages: number; pageSize: number; query: LeadQuery; owners: Owner[]; isAdmin: boolean; openId: string | null };

export function LeadsView({ leads, query, owners, isAdmin, openId, ...info }: Props) {
  const { change, pending } = useQuery();
  const [open, setOpen] = useState(openId);
  const [adding, setAdding] = useState(false);
  const close = useCallback(() => {
    setOpen(null);
    if (openId) change({ lead: undefined });
  }, [openId, change]);
  const oldest = query.sort === "oldest";
  const sort = () => change({ sort: oldest ? undefined : "oldest" });
  const SortIcon = oldest ? ArrowUp : ArrowDown;
  const filtered = Boolean(query.q || query.status || query.owner);
  const filters = new URLSearchParams(Object.entries({ q: query.q, status: query.status, owner: query.owner }).filter((entry): entry is [string, string] => Boolean(entry[1])));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={query.q} label="Search leads" placeholder="Name, email or phone" change={change} />
        <Filter name="status" label="Filter by status" all="All statuses" options={STATUS_LABELS} value={query.status} change={change} />
        <OwnerFilter owners={owners} value={query.owner} change={change} />
        <Button variant="outline" onClick={sort} className="md:hidden">{oldest ? "Oldest first" : "Newest first"} <SortIcon aria-hidden="true" /></Button>
        <div className="flex gap-3 xl:ml-auto">
          <Button variant="outline" asChild title="Download the leads that match the filters">
            <a href={`/api/leads/export?${filters}`} download><Download aria-hidden="true" /> Export CSV</a>
          </Button>
          <Button onClick={() => setAdding(true)}><Plus aria-hidden="true" /> Add lead</Button>
        </div>
      </div>
      <section aria-label="Leads" aria-busy={pending} className={cn("overflow-hidden rounded-xl border bg-card shadow-sm transition-opacity", pending && "opacity-60")}>
        {leads.length === 0 ? (
          <div className="grid justify-items-center gap-4 px-6 py-16 text-center">
            <p className="text-lg font-medium">{filtered ? "No leads match" : "No leads yet"}</p>
            <p className="text-muted-foreground">{filtered ? "Try another word, status or owner." : "Add a lead, or sign up on the homepage to see the first one here."}</p>
            {filtered && <Button variant="outline" onClick={() => change({ q: undefined, status: undefined, owner: undefined })}>Show all leads</Button>}
          </div>
        ) : (
          <>
            <Table className="hidden md:table">
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60 [&_th]:text-muted-foreground">
                  <TableHead className="pl-5">Lead Name</TableHead>
                  <TableHead className="hidden lg:table-cell">Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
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
                  <TableRow key={lead.id}>
                    <TableCell className="max-w-56 py-3 pl-5">
                      <span className="block truncate font-medium">{lead.name}</span>
                      <span className="block truncate text-muted-foreground lg:hidden">{lead.email}</span>
                    </TableCell>
                    <TableCell className="hidden max-w-64 truncate lg:table-cell">{lead.email}</TableCell>
                    <TableCell>
                      {lead.phone}
                      <FollowUpDay lead={lead} className="flex" />
                    </TableCell>
                    <TableCell><StatusSelect lead={lead} /></TableCell>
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
                  <FollowUpDay lead={lead} />
                </li>
              ))}
            </ul>
            <Pages {...info} noun={info.total === 1 ? "lead" : "leads"} change={change} />
          </>
        )}
      </section>
      <LeadDetails id={open} owners={owners} isAdmin={isAdmin} onClose={close} />
      <LeadForm open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
