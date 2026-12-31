import { ok, teamOnly } from "@/lib/api";
import { listEmails } from "@/lib/leads";
import { emailQuerySchema } from "@/lib/validation";

export const GET = teamOnly(async (request) =>
  ok(await listEmails(emailQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams)))),
);
