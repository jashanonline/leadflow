import { after } from "next/server";
import { fail, ok, readBody, teamOnly } from "@/lib/api";
import { processDueJobs } from "@/lib/email-jobs";
import { DuplicateEmailError, registerLead } from "@/lib/leads";
import { manualLeadSchema } from "@/lib/validation";

/** A lead that the team adds, for example after a phone call. */
export const POST = teamOnly(async (request, _context, user) => {
  const body = await readBody(request, manualLeadSchema);
  if ("refused" in body) return body.refused;
  const { sendEmails, ...input } = body.data;
  try {
    const lead = await registerLead(input, new Date(), { addedBy: user.name, sendEmails });
    if (sendEmails) after(() => processDueJobs({ leadId: lead.id, type: "WELCOME" }).catch(() => console.error("The welcome email waits for the worker.")));
    return ok({ id: lead.id }, 201);
  } catch (error) {
    if (!(error instanceof DuplicateEmailError)) throw error;
    return fail(409, "A lead with this email address already exists.", { fields: { email: "A lead with this email address already exists." } });
  }
});
