import { ok, readBody, teamOnly } from "@/lib/api";
import { importLeads } from "@/lib/leads";
import { importSchema } from "@/lib/validation";

/** Leads from a file that the browser has already split into rows. */
export const POST = teamOnly(async (request, _context, user) => {
  const body = await readBody(request, importSchema, 500_000);
  return "refused" in body ? body.refused : ok(await importLeads(body.data.rows, user.name));
});
