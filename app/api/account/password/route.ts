import { fail, ok, readBody, teamOnly } from "@/lib/api";
import { takeTry } from "@/lib/rate-limit";
import { changeOwnPassword } from "@/lib/team";
import { passwordChangeSchema } from "@/lib/validation";

/** Ends every open session of this account, so the browser logs in again afterwards. */
export const POST = teamOnly(async (request, _context, user) => {
  const body = await readBody(request, passwordChangeSchema);
  if ("refused" in body) return body.refused;
  const tries = await takeTry(`password:${user.id}`, 10, 15 * 60 * 1000);
  if (!tries.allowed) return fail(429, "Too many tries. Please wait 15 minutes and try again.", { retryAfter: tries.retryAfter });
  if (!(await changeOwnPassword(user.id, body.data.current, body.data.password))) {
    return fail(422, "The current password is not correct.", { fields: { current: "The current password is not correct." } });
  }
  return ok({ saved: true });
});
