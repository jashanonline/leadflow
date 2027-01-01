import { after } from "next/server";
import { fail, ok, readBody, teamOnly } from "@/lib/api";
import { bookCall, cancelCall, SlotTakenError } from "@/lib/booking";
import { processDueJobs } from "@/lib/email-jobs";
import { getLead } from "@/lib/leads";
import { teamBookingSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

/** The team books a call, or moves it. */
export const POST = teamOnly<Context>(async (request, { params }, user) => {
  const body = await readBody(request, teamBookingSchema);
  if ("refused" in body) return body.refused;
  const { id } = await params;
  try {
    if (!(await bookCall(id, body.data.startsAt, { author: user.name }))) return fail(404, "This lead no longer exists.");
  } catch (error) {
    if (error instanceof SlotTakenError) return fail(409, "This time is no longer free. Please choose another one.");
    throw error;
  }
  after(() => processDueJobs({ leadId: id, type: "BOOKING" }).catch(() => console.error("The booking email waits for the worker.")));
  return ok(await getLead(id), 201);
});

export const DELETE = teamOnly<Context>(async (_request, { params }, user) => {
  const { id } = await params;
  return (await cancelCall(id, user.name)) ? ok(await getLead(id)) : fail(404, "There is no call to cancel.");
});
