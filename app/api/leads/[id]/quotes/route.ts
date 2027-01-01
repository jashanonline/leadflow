import { after } from "next/server";
import { fail, ok, readBody, teamOnly } from "@/lib/api";
import { processDueJobs } from "@/lib/email-jobs";
import { createQuote, PastDateError } from "@/lib/quotes";
import { quoteSchema } from "@/lib/validation";

/** Creates a quote and emails the link to the customer. */
export const POST = teamOnly<{ params: Promise<{ id: string }> }>(async (request, { params }, user) => {
  const body = await readBody(request, quoteSchema);
  if ("refused" in body) return body.refused;
  try {
    const lead = await createQuote((await params).id, body.data, user);
    if (!lead) return fail(404, "This lead no longer exists.");
    after(() => processDueJobs({ leadId: lead.id, type: "QUOTE" }).catch(() => console.error("The quote email waits for the worker.")));
    return ok(lead, 201);
  } catch (error) {
    if (error instanceof PastDateError) return fail(422, "Choose a last day that is not in the past.");
    throw error;
  }
});
