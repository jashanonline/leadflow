import { fail, ok, teamOnly } from "@/lib/api";
import { withdrawQuote } from "@/lib/quotes";

/** Withdraws an open quote. It stays in the list. */
export const DELETE = teamOnly<{ params: Promise<{ id: string }> }>(async (_request, { params }, user) =>
  (await withdrawQuote((await params).id, user.name)) ? ok({ withdrawn: true }) : fail(409, "This quote is no longer open."),
);
