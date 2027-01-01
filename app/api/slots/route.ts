import { ok, teamOnly } from "@/lib/api";
import { listSlots } from "@/lib/booking";

export const GET = teamOnly(async () => {
  const { slots, settings } = await listSlots();
  return ok({ slots, timeZone: settings.timeZone, enabled: settings.enabled });
});
