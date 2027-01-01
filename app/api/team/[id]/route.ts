import { adminOnly, fail, ok, readBody } from "@/lib/api";
import { removeMember, updateMember } from "@/lib/team";
import { memberChangesSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };
const gone = () => fail(404, "This account no longer exists.");
// Admins can not change or remove themselves, so at least one admin always stays.
const self = () => fail(409, "You can not do this to your own account.");

export const PATCH = adminOnly<Context>(async (request, { params }, user) => {
  const { id } = await params;
  if (id === user.id) return self();
  const body = await readBody(request, memberChangesSchema);
  if ("refused" in body) return body.refused;
  return (await updateMember(id, body.data)) ? ok({ saved: true }) : gone();
});

export const DELETE = adminOnly<Context>(async (_request, { params }, user) => {
  const { id } = await params;
  if (id === user.id) return self();
  return (await removeMember(id)) ? ok({ deleted: true }) : gone();
});
