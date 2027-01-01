import { Flame, Snowflake, Thermometer } from "lucide-react";
import type { Score } from "@/lib/score";
import { cn } from "@/lib/utils";

const looks = { Hot: [Flame, "text-red-700"], Warm: [Thermometer, "text-amber-800"], Cold: [Snowflake, "text-slate-600"] } as const;

/** Sold and lost leads have no score, so nothing is shown. */
export function ScoreLabel({ score, className }: { score: Score | null; className?: string }) {
  if (!score) return null;
  const [Icon, color] = looks[score.label];
  return (
    <span title={score.reasons.join("\n")} className={cn("inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap", color, className)}>
      <Icon aria-hidden="true" className="size-4" /> {score.label} {score.points}
    </span>
  );
}
