import { Badge } from "@/components/ui/badge";
import { QUOTE_LABELS, type QuoteState } from "@/lib/quote-state";

const colors: Record<QuoteState, string> = { SENT: "bg-blue-100 text-blue-900", ACCEPTED: "bg-green-100 text-green-900", DECLINED: "bg-red-100 text-red-900", WITHDRAWN: "bg-slate-200 text-slate-800", EXPIRED: "bg-amber-100 text-amber-950" };
export const QuoteBadge = ({ state }: { state: QuoteState }) => <Badge className={colors[state]}>{QUOTE_LABELS[state]}</Badge>;
