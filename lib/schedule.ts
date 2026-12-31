import { DAY_MS } from "./constants";

/** 24 hours. One minute in test mode, which production ignores. */
export function reminderDelayMs(): number {
  const testMode = process.env.REMINDER_TEST_MODE === "true" && process.env.NODE_ENV !== "production";
  return testMode ? 60_000 : DAY_MS;
}
