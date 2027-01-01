import { adminOnly, ok, readBody } from "@/lib/api";
import { saveBookingSettings } from "@/lib/booking-settings";
import { bookingSettingsSchema } from "@/lib/validation";

/** When calls can be booked. Calls that are already booked stay. */
export const PATCH = adminOnly(async (request) => {
  const body = await readBody(request, bookingSettingsSchema);
  if ("refused" in body) return body.refused;
  await saveBookingSettings(body.data);
  return ok({ saved: true });
});
