import { fail, ok, readBody, teamOnly } from "@/lib/api";
import { addNote } from "@/lib/leads";
import { noteSchema } from "@/lib/validation";

export const POST = teamOnly<{ params: Promise<{ id: string }> }>(async (request, { params }, user) => {
  const body = await readBody(request, noteSchema);
  if ("refused" in body) return body.refused;
  const lead = await addNote((await params).id, body.data.text, user.name);
  return lead ? ok(lead, 201) : fail(404, "This lead no longer exists.");
});
