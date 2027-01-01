import { adminOnly, fail, ok, readBody } from "@/lib/api";
import { addAutomation, UnknownTemplateError } from "@/lib/automations";
import { automationSchema } from "@/lib/validation";

export const POST = adminOnly(async (request) => {
  const body = await readBody(request, automationSchema);
  if ("refused" in body) return body.refused;
  try {
    return ok(await addAutomation(body.data), 201);
  } catch (error) {
    if (error instanceof UnknownTemplateError) return fail(422, "This template no longer exists.", { fields: { templateId: "This template no longer exists." } });
    throw error;
  }
});
