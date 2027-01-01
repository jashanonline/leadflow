import { after } from "next/server";
import { fail, ok, readBody } from "@/lib/api";
import { bookCall, cancelCall, SlotTakenError } from "@/lib/booking";
import { processDueJobs } from "@/lib/email-jobs";
import { readToken } from "@/lib/links";
import { brokenLink, publicChange } from "@/lib/public-api";
import { publicBookingSchema, tokenSchema } from "@/lib/validation";

/** Public: the customer chooses a time through a signed link. */
export const POST = publicChange(async (request) => {
  const body = await readBody(request, publicBookingSchema);
  if ("refused" in body) return body.refused;
  const leadId = readToken("book", body.data.token);
  if (!leadId) return brokenLink();
  try {
    if (!(await bookCall(leadId, body.data.startsAt, { timeZone: body.data.timeZone }))) return brokenLink();
  } catch (error) {
    if (error instanceof SlotTakenError) return fail(409, "This time is no longer free. Please choose another one.");
    throw error;
  }
  after(() => processDueJobs({ leadId, type: "BOOKING" }).catch(() => console.error("The booking email waits for the worker.")));
  return ok({ booked: true }, 201);
});

export const DELETE = publicChange(async (request) => {
  const body = await readBody(request, tokenSchema);
  if ("refused" in body) return body.refused;
  const leadId = readToken("book", body.data.token);
  if (!leadId) return brokenLink();
  return (await cancelCall(leadId)) ? ok({ cancelled: true }) : fail(404, "There is no call to cancel.");
});
