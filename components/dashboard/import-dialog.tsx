"use client";

import { Download, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useSend } from "@/components/dashboard/use-send";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_IMPORT } from "@/lib/constants";
import { readLeadFile, type ImportRow } from "@/lib/csv";

type Result = { added: number; duplicates: number; problems: { line: number; text: string }[] };
const SAMPLE = "data:text/csv;charset=utf-8," + encodeURIComponent('Name,Email,Phone,Value,Tags\r\nAlex Morgan,alex@example.test,(555) 555-0142,1200,"vip; spring"\r\n');
const count = (n: number, noun = "lead") => `${n} ${noun}${n === 1 ? "" : "s"}`;

export function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader title="Import leads" description={`A CSV file from Excel, Google Sheets or another program, with up to ${MAX_IMPORT} leads.`} />
        <Content onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function Content({ onClose }: { onClose: () => void }) {
  const { send, sending } = useSend();
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  async function choose(file: File | undefined) {
    setRows([]);
    setProblem("");
    if (!file) return;
    if (file.size > 400_000) return setProblem("This file is too large. Split it into smaller files.");
    const read = readLeadFile(await file.text());
    if ("problem" in read) return setProblem(read.problem);
    if (read.rows.length > MAX_IMPORT) return setProblem(`This file has ${read.rows.length} leads. Import ${MAX_IMPORT} or fewer at a time.`);
    setRows(read.rows);
  }
  async function submit() {
    const answer = await send<Result>("POST", "/api/leads/import", { rows });
    if (answer.ok) setResult(answer.data);
    else setProblem(answer.error);
  }

  if (result) {
    return (
      <div className="grid gap-4">
        <p role="status" className="text-base font-medium">{count(result.added)} added.</p>
        {result.duplicates > 0 && <p>{count(result.duplicates)} skipped, because the email address was already in the list.</p>}
        {result.problems.length > 0 && (
          <div className="grid gap-2">
            <p>{count(result.problems.length)} not added:</p>
            <ul className="max-h-48 divide-y overflow-y-auto rounded-lg border">
              {result.problems.map(({ line, text }) => <li key={line} className="px-3 py-2"><span className="font-medium">{rows[line - 1]?.name || `Lead ${line}`}:</span> {text}</li>)}
            </ul>
          </div>
        )}
        <Button onClick={onClose} className="justify-self-end">Done</Button>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="import-file">CSV file</Label>
        <Input id="import-file" type="file" accept=".csv,text/csv" onChange={(event) => choose(event.target.files?.[0])} className="cursor-pointer py-1.5 file:mr-3 file:cursor-pointer" />
        <p className="text-muted-foreground">The first line needs the titles Name, Email and Phone. Value and Tags are optional. <a href={SAMPLE} download="leads-example.csv" className="inline-flex items-center gap-1 font-medium text-primary hover:underline"><Download aria-hidden="true" className="size-3.5" /> Example file</a></p>
      </div>
      {rows.length > 0 && (
        <div className="grid gap-2">
          <p className="font-medium">{count(rows.length)} found</p>
          <ul className="divide-y rounded-lg border">
            {rows.slice(0, 4).map((row, i) => <li key={i} className="grid grid-cols-2 gap-3 px-3 py-2"><span className="truncate font-medium">{row.name}</span><span className="truncate text-muted-foreground">{row.email}</span></li>)}
            {rows.length > 4 && <li className="px-3 py-2 text-muted-foreground">and {rows.length - 4} more</li>}
          </ul>
          <p className="text-muted-foreground">Imported leads get no automatic emails.</p>
        </div>
      )}
      {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">{problem}</p>}
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button disabled={sending || !rows.length} onClick={submit}>{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} Import {rows.length ? count(rows.length) : "leads"}</Button>
      </div>
    </div>
  );
}
