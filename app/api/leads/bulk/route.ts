import { adminOnly, fail, ok, readBody, teamOnly } from "@/lib/api";
import { deleteLeads, UnknownOwnerError, updateLeads } from "@/lib/leads";
import { bulkDeleteSchema, bulkSchema } from "@/lib/validation";

/** One change for many leads: status, owner or an extra tag. */
export const PATCH = teamOnly(async (request, _context, user) => {
  const body = await readBody(request, bulkSchema);
  if ("refused" in body) return body.refused;
  try {
    return ok({ changed: await updateLeads(body.data, user.name) });
  } catch (error) {
    if (error instanceof UnknownOwnerError) return fail(422, "This team member no longer exists.");
    throw error;
  }
});

export const DELETE = adminOnly(async (request) => {
  const body = await readBody(request, bulkDeleteSchema);
  return "refused" in body ? body.refused : ok({ deleted: await deleteLeads(body.data.ids) });
});
