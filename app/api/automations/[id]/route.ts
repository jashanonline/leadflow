import { adminOnly, fail, ok, readBody } from "@/lib/api";
import { removeAutomation, switchAutomation } from "@/lib/automations";
import { automationChangesSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };
const gone = () => fail(404, "This automation no longer exists.");

export const PATCH = adminOnly<Context>(async (request, { params }) => {
  const body = await readBody(request, automationChangesSchema);
  if ("refused" in body) return body.refused;
  return (await switchAutomation((await params).id, body.data.active)) ? ok({ saved: true }) : gone();
});

export const DELETE = adminOnly<Context>(async (_request, { params }) => ((await removeAutomation((await params).id)) ? ok({ deleted: true }) : gone()));
