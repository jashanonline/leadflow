import { fail, ok, readJson, refuseOtherSites, teamOnly } from "@/lib/api";
import { getLead, updateLeadStatus } from "@/lib/leads";
import { fieldErrors, statusSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export const GET = teamOnly<Context>(async (_request, { params }) => {
  const lead = await getLead((await params).id);
  return lead ? ok(lead) : fail(404, "This lead no longer exists.");
});

export const PATCH = teamOnly<Context>(async (request, { params }) => {
  const refused = refuseOtherSites(request);
  if (refused) return refused;
  const parsed = statusSchema.safeParse(await readJson(request));
  if (!parsed.success) return fail(422, "Choose a valid status.", { fields: fieldErrors(parsed.error) });
  const lead = await updateLeadStatus((await params).id, parsed.data.status);
  return lead ? ok(lead) : fail(404, "This lead no longer exists.");
});
