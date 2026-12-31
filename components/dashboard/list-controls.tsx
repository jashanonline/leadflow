"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Change = (values: Record<string, string | undefined>) => void;

export function SearchBox({ value, label, placeholder, change }: { value: string; label: string; placeholder: string; change: Change }) {
  const [text, setText] = useState(value);
  const [known, setKnown] = useState(value);
  if (value !== known) {
    // Follow a change from outside, such as the back button. While someone is typing, the
    // address is behind the box, and following it would remove the newest letters.
    if (text.trim() === known) setText(value);
    setKnown(value);
  }
  useEffect(() => {
    if (text.trim() === value) return;
    const timer = setTimeout(() => change({ q: text.trim() || undefined }), 300);
    return () => clearTimeout(timer);
  }, [text, value, change]);
  return (
    <div className="relative w-full sm:w-72">
      <Search aria-hidden="true" className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
      <Input type="search" aria-label={label} placeholder={placeholder} maxLength={100} value={text} onChange={(event) => setText(event.target.value)} className="pl-9" />
    </div>
  );
}

export function Filter({ name, label, all, options, value, change }: { name: string; label: string; all: string; options: Record<string, string>; value?: string; change: Change }) {
  return (
    <Select value={value ?? "ALL"} onValueChange={(next) => change({ [name]: next === "ALL" ? undefined : next })}>
      <SelectTrigger aria-label={label} className="min-w-40 bg-card max-sm:flex-1">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        <SelectItem value="ALL">{all}</SelectItem>
        {Object.entries(options).map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function Pages({ page, pages, total, pageSize, noun, change }: { page: number; pages: number; total: number; pageSize: number; noun: string; change: Change }) {
  const go = (n: number) => change({ page: n === 1 ? undefined : String(n) });
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm sm:px-5">
      <p className="text-muted-foreground">
        {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} {noun}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft aria-hidden="true" /> Previous</Button>
        <span className="px-1">Page {page} of {pages}</span>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => go(page + 1)}>Next <ChevronRight aria-hidden="true" /></Button>
      </div>
    </nav>
  );
}
