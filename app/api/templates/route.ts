import { fail, ok, readBody, teamOnly } from "@/lib/api";
import { addTemplate, DuplicateTemplateError, listTemplates } from "@/lib/templates";
import { templateSchema } from "@/lib/validation";

export const GET = teamOnly(async () => ok({ templates: await listTemplates() }));

export const POST = teamOnly(async (request) => {
  const body = await readBody(request, templateSchema);
  if ("refused" in body) return body.refused;
  try {
    return ok(await addTemplate(body.data), 201);
  } catch (error) {
    if (!(error instanceof DuplicateTemplateError)) throw error;
    return fail(409, "Another template has this name.", { fields: { name: "Another template has this name." } });
  }
});
