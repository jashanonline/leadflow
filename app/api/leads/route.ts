import { after } from "next/server";
import { fail, ok, readJson, refuseOtherSites, safely, teamOnly } from "@/lib/api";
import { getBookingSettings } from "@/lib/booking-settings";
import { processDueJobs } from "@/lib/email-jobs";
import { tokenFor } from "@/lib/links";
import { DuplicateEmailError, listLeads, registerLead } from "@/lib/leads";
import { clientAddress, takeTry } from "@/lib/rate-limit";
import { fieldErrors, leadQuerySchema, signupSchema } from "@/lib/validation";

const WINDOW = 10 * 60 * 1000;

/** Public: the signup form. The answer never contains saved lead details. */
export const POST = safely(async (request) => {
  const refused = refuseOtherSites(request);
  if (refused) return refused;

  const parsed = signupSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail(422, "Please check the form.", { fields: fieldErrors(parsed.error) });

  // Without a trusted proxy every visitor shares one address, so that limit is higher.
  const limit = process.env.TRUST_PROXY === "true" ? 10 : 60;
  const tries = await takeTry(`signup:${clientAddress(request.headers)}`, limit, WINDOW);
  if (!tries.allowed) return fail(429, "Too many signups right now. Please try again in a few minutes.", { retryAfter: tries.retryAfter });

  let booking: string | null = null;
  try {
    const { utmSource, utmCampaign, ...person } = parsed.data;
    const lead = await registerLead(person, new Date(), { utmSource, utmCampaign });
    booking = (await getBookingSettings()).enabled ? tokenFor("book", lead.id) : null;
    // Send the welcome email after the answer. If this fails, the worker takes over.
    after(() => processDueJobs({ leadId: lead.id, type: "WELCOME" }).catch(() => console.error("The welcome email waits for the worker.")));
  } catch (error) {
    if (!(error instanceof DuplicateEmailError)) throw error;
    return fail(409, "Please check the form.", { fields: { email: "This email address is already signed up." } });
  }
  return ok({ message: "You are on the list.", booking }, 201);
});

/** Private: list, search (q), filter (status, owner, tag), sort and page. */
export const GET = teamOnly(async (request, _context, user) => {
  const query = leadQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
  return ok(await listLeads(query, user.id));
});
