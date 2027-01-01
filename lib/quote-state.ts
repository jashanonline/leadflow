import type { QuoteStatus } from "./constants";

/** The day it still is somewhere on Earth, so a quote never ends too early for a customer. */
export const quoteDay = (now: Date) => new Date(now.getTime() - 12 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** An open quote ends by itself after its last day. */
export type QuoteState = QuoteStatus | "EXPIRED";
export const quoteState = (quote: { status: QuoteStatus; validUntil: string }, now = new Date()): QuoteState => (quote.status === "SENT" && quote.validUntil < quoteDay(now) ? "EXPIRED" : quote.status);
export const QUOTE_LABELS: Record<QuoteState, string> = { SENT: "Open", ACCEPTED: "Accepted", DECLINED: "Declined", WITHDRAWN: "Withdrawn", EXPIRED: "Expired" };
export const showDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
