import { after } from "next/server";
import { fail, ok, readBody, teamOnly } from "@/lib/api";
import { processDueJobs } from "@/lib/email-jobs";
import { UnsubscribedError, writeEmail } from "@/lib/personal-email";
import { personalEmailSchema } from "@/lib/validation";

/** Sends an email that a team member wrote. */
export const POST = teamOnly<{ params: Promise<{ id: string }> }>(async (request, { params }, user) => {
  const body = await readBody(request, personalEmailSchema);
  if ("refused" in body) return body.refused;
  try {
    const lead = await writeEmail((await params).id, body.data, user);
    if (!lead) return fail(404, "This lead no longer exists.");
    after(() => processDueJobs({ leadId: lead.id, type: "PERSONAL" }).catch(() => console.error("The email waits for the worker.")));
    return ok(lead, 201);
  } catch (error) {
    if (error instanceof UnsubscribedError) return fail(422, "This person unsubscribed from emails.");
    throw error;
  }
});
