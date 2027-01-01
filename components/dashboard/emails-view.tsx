"use client";

import { TriangleAlert } from "lucide-react";
import { Filter, Pages, SearchBox } from "@/components/dashboard/list-controls";
import { LocalTime } from "@/components/dashboard/local-time";
import { useQuery } from "@/components/dashboard/use-query";
import { DeliveryBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DELIVERY_LABELS, EMAIL_TYPE_LABELS } from "@/lib/constants";
import type { EmailRow } from "@/lib/leads";
import type { EmailQuery } from "@/lib/validation";
import { cn } from "@/lib/utils";

type Props = { emails: EmailRow[]; total: number; page: number; pages: number; pageSize: number; query: EmailQuery; late: number };

const info = (email: EmailRow) => {
  if (!email.errorMessage) return email.subject ?? "";
  return email.deliveryStatus === "PENDING" ? `${email.errorMessage} Try ${email.attemptCount} failed, another follows.` : email.errorMessage;
};

export function EmailsView({ emails, query, late, ...rest }: Props) {
  const { change, pending } = useQuery();
  const filtered = Boolean(query.q || query.type || query.status);
  return (
    <div className="grid gap-4">
      {late > 0 && (
        <p role="status" className="flex items-start gap-3 rounded-lg bg-amber-100 px-4 py-3 text-sm text-amber-950">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{late} {late === 1 ? "email is" : "emails are"} more than 3 minutes late. Check that the email worker is running (npm run worker).</span>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={query.q} label="Search emails by recipient" placeholder="Recipient name or email" change={change} />
        <Filter name="type" label="Filter by email type" all="All types" options={EMAIL_TYPE_LABELS} value={query.type} change={change} />
        <Filter name="status" label="Filter by delivery status" all="All statuses" options={DELIVERY_LABELS} value={query.status} change={change} />
      </div>
      <section aria-label="Emails" aria-busy={pending} className={cn("overflow-hidden rounded-xl border bg-card shadow-sm transition-opacity", pending && "opacity-60")}>
        {emails.length === 0 ? (
          <div className="grid justify-items-center gap-4 px-6 py-16 text-center">
            <p className="text-lg font-medium">{filtered ? "No emails match" : "No emails yet"}</p>
            <p className="text-muted-foreground">{filtered ? "Try another word or filter." : "The first signup creates a welcome email and a reminder."}</p>
            {filtered && <Button variant="outline" onClick={() => change({ q: undefined, type: undefined, status: undefined })}>Show all emails</Button>}
          </div>
        ) : (
          <>
            <Table className="hidden md:table">
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60 [&_th]:text-muted-foreground">
                  <TableHead className="pl-5">Recipient</TableHead>
                  <TableHead>Email Type</TableHead>
                  <TableHead>Delivery Status</TableHead>
                  <TableHead>Scheduled</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead className="hidden pr-5 lg:table-cell">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {emails.map((email) => (
                  <TableRow key={email.id}>
                    <TableCell className="max-w-60 py-3 pl-5">
                      <span className="block truncate font-medium">{email.lead.name}</span>
                      <span className="block truncate text-muted-foreground">{email.lead.email}</span>
                    </TableCell>
                    <TableCell>{EMAIL_TYPE_LABELS[email.emailType]}</TableCell>
                    <TableCell title={info(email) || undefined}><DeliveryBadge status={email.deliveryStatus} /></TableCell>
                    <TableCell><LocalTime value={email.scheduledAt} /></TableCell>
                    <TableCell>{email.sentAt ? <LocalTime value={email.sentAt} /> : <span className="text-muted-foreground">Not sent</span>}</TableCell>
                    <TableCell className="hidden max-w-72 pr-5 whitespace-normal text-muted-foreground lg:table-cell">{info(email)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <ul className="divide-y md:hidden">
              {emails.map((email) => (
                <li key={email.id} className="grid gap-1 p-4 text-sm">
                  <p className="flex items-center justify-between gap-3 text-base font-medium"><span className="truncate">{email.lead.name}</span> <DeliveryBadge status={email.deliveryStatus} /></p>
                  <p className="truncate text-muted-foreground">{email.lead.email}</p>
                  <p>{EMAIL_TYPE_LABELS[email.emailType]} email, {email.sentAt ? <>sent <LocalTime value={email.sentAt} /></> : <>scheduled for <LocalTime value={email.scheduledAt} /></>}</p>
                  {info(email) && <p className="text-muted-foreground">{info(email)}</p>}
                </li>
              ))}
            </ul>
            <Pages {...rest} noun={rest.total === 1 ? "email" : "emails"} change={change} />
          </>
        )}
      </section>
    </div>
  );
}
