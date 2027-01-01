import { fail, ok, readBody, refuseOtherSites, safely } from "@/lib/api";
import { readToken } from "@/lib/links";
import { unsubscribe } from "@/lib/unsubscribe";
import { tokenSchema } from "@/lib/validation";

/** Public: the button behind the link in every email. The answer says nothing about the lead. */
export const POST = safely(async (request) => {
  const refused = refuseOtherSites(request);
  if (refused) return refused;
  const body = await readBody(request, tokenSchema);
  if ("refused" in body) return body.refused;
  const leadId = readToken("unsubscribe", body.data.token);
  if (!leadId) return fail(422, "This link is not complete. Please open it from the email again.");
  await unsubscribe(leadId);
  return ok({ done: true });
});
