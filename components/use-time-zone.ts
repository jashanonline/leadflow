"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};
/** The reader's own time zone. The server does not know it, so it is null there. */
export const useTimeZone = () => useSyncExternalStore(never, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => null);
