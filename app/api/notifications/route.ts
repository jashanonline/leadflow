import { ok, teamOnly } from "@/lib/api";
import { markSeen } from "@/lib/notifications";

/** Marks everything as seen for the person who is logged in. */
export const POST = teamOnly(async (_request, _context, user) => {
  await markSeen(user.id);
  return ok({ saved: true });
});
