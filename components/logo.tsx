import { cn } from "@/lib/utils";

/** An L that flows into one lead: the dot. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="8" fill="#4F46E5" />
      <path d="M10 7v9.5A6.5 6.5 0 0 0 16.5 23H18" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="24" cy="23" r="2.6" fill="#fff" />
      <path d="M17 14.5h7" stroke="#C7D2FE" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight", className)}>
      <LogoMark />
      LeadFlow
    </span>
  );
}
