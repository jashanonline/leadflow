"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";

/** Filters live in the address bar, so a filtered list can be reloaded or shared. */
export function useQuery() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  const change = useCallback(
    (values: Record<string, string | undefined>) => {
      // The address may have changed since this render, so read the current one.
      const next = new URLSearchParams(window.location.search);
      if (!("page" in values)) next.delete("page");
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      start(() => router.replace(next.size ? `${path}?${next}` : path, { scroll: false }));
    },
    [path, router],
  );
  return { params, change, pending };
}
