import { fail, ok, readBody, teamOnly } from "@/lib/api";
import { DuplicateTemplateError, removeTemplate, TemplateInUseError, updateTemplate } from "@/lib/templates";
import { templateSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };
const gone = () => fail(404, "This template no longer exists.");

export const PATCH = teamOnly<Context>(async (request, { params }) => {
  const body = await readBody(request, templateSchema);
  if ("refused" in body) return body.refused;
  try {
    return (await updateTemplate((await params).id, body.data)) ? ok({ saved: true }) : gone();
  } catch (error) {
    if (!(error instanceof DuplicateTemplateError)) throw error;
    return fail(409, "Another template has this name.", { fields: { name: "Another template has this name." } });
  }
});

export const DELETE = teamOnly<Context>(async (_request, { params }) => {
  try {
    return (await removeTemplate((await params).id)) ? ok({ deleted: true }) : gone();
  } catch (error) {
    if (error instanceof TemplateInUseError) return fail(409, "An automation uses this template. Remove the automation first.");
    throw error;
  }
});
