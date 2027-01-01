import { adminOnly, fail, ok, readBody } from "@/lib/api";
import { addMember, DuplicateMemberError, listTeam } from "@/lib/team";
import { newMemberSchema } from "@/lib/validation";

export const GET = adminOnly(async () => ok({ members: await listTeam() }));

export const POST = adminOnly(async (request) => {
  const body = await readBody(request, newMemberSchema);
  if ("refused" in body) return body.refused;
  try {
    return ok(await addMember(body.data), 201);
  } catch (error) {
    if (!(error instanceof DuplicateMemberError)) throw error;
    return fail(409, "This email address already has an account.", { fields: { email: "This email address already has an account." } });
  }
});
