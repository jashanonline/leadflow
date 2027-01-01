"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_TAGS, readTags } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function Tags({ saved, className }: { saved: string; className?: string }) {
  const tags = readTags(saved);
  if (!tags.length) return null;
  return <span className={cn("flex flex-wrap gap-1", className)}>{tags.map((tag) => <Badge key={tag} className="max-w-full truncate bg-slate-100 text-slate-700">{tag}</Badge>)}</span>;
}

/** Saved on request, because half an amount is also an amount. */
export function ValueInput({ value, disabled, save }: { value: number | null; disabled: boolean; save: (value: number | null) => void }) {
  const [text, setText] = useState(value?.toString() ?? "");
  const number = text ? Number(text) : null;
  return (
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (number !== value) save(number); }}>
      <div className="relative">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">$</span>
        <Input id="lead-value" inputMode="numeric" placeholder="0" maxLength={9} value={text} disabled={disabled} onChange={(event) => setText(event.target.value.replace(/\D/g, ""))} className="w-36 pl-7" />
      </div>
      {number !== value && <Button type="submit" disabled={disabled}>Save</Button>}
    </form>
  );
}

export function TagEditor({ saved, disabled, save }: { saved: string; disabled: boolean; save: (tags: string[]) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const tags = readTags(saved);
  async function add(event: React.FormEvent) {
    event.preventDefault();
    const tag = text.trim().toLowerCase();
    if (tag && (await save([...tags, tag]))) setText("");
  }
  return (
    <div className="grid gap-2">
      {tags.length > 0 && (
        <ul aria-label="Tags" className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li key={tag} className="flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pr-1 pl-2.5 text-slate-800">
              {tag}
              <button type="button" disabled={disabled} aria-label={`Remove the tag ${tag}`} onClick={() => save(tags.filter((t) => t !== tag))} className="grid size-5 cursor-pointer place-items-center rounded-full outline-none hover:bg-slate-300 focus-visible:ring-3 focus-visible:ring-ring/50">
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {tags.length < MAX_TAGS && (
        <form onSubmit={add} className="flex gap-2">
          <Input aria-label="New tag" placeholder="Add a tag" maxLength={24} value={text} disabled={disabled} onChange={(event) => setText(event.target.value)} className="w-36" />
          {text.trim() && <Button type="submit" variant="outline" disabled={disabled}><Plus aria-hidden="true" /> Add</Button>}
        </form>
      )}
    </div>
  );
}
