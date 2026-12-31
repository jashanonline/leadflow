import { ok, teamOnly } from "@/lib/api";
import { getStats } from "@/lib/leads";
import { daysSchema } from "@/lib/validation";

export const GET = teamOnly(async (request) =>
  ok(await getStats(daysSchema.parse(Number(new URL(request.url).searchParams.get("days"))))),
);
