import { adminOnly, fail, ok, readBody, teamOnly } from "@/lib/api";
import { deleteLead, DuplicateEmailError, getLead, NotLostError, UnknownOwnerError, updateLead } from "@/lib/leads";
import { leadChangesSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };
const gone = () => fail(404, "This lead no longer exists.");

export const GET = teamOnly<Context>(async (_request, { params }) => {
  const lead = await getLead((await params).id);
  return lead ? ok(lead) : gone();
});

/** Changes the status, owner, follow-up date, value, tags, reason or contact details. */
export const PATCH = teamOnly<Context>(async (request, { params }, user) => {
  const body = await readBody(request, leadChangesSchema);
  if ("refused" in body) return body.refused;
  try {
    const lead = await updateLead((await params).id, body.data, user.name);
    return lead ? ok(lead) : gone();
  } catch (error) {
    if (error instanceof DuplicateEmailError) return fail(409, "Another lead has this email address.", { fields: { email: "Another lead has this email address." } });
    if (error instanceof UnknownOwnerError) return fail(422, "This team member no longer exists.");
    if (error instanceof NotLostError) return fail(422, "Only a lost lead can have a reason.");
    throw error;
  }
});

export const DELETE = adminOnly<Context>(async (_request, { params }) => ((await deleteLead((await params).id)) ? ok({ deleted: true }) : gone()));
