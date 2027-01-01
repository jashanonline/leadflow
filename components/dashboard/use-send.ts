"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { FieldErrors } from "@/lib/validation";

type Answer<T> = { ok: true; data: T } | { ok: false; error: string; fields?: FieldErrors };

/** Sends a change to the private API and reads the page again when it was saved. */
export function useSend() {
  const router = useRouter();
  const [sending, setSending] = useState(false);

  const send = useCallback(
    async <T = unknown>(method: "POST" | "PATCH" | "DELETE", url: string, body: unknown = {}): Promise<Answer<T>> => {
      setSending(true);
      try {
        const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const data = await response.json().catch(() => null);
        if (response.status === 401) router.replace("/login");
        if (!response.ok) return { ok: false, error: data?.error ?? "Something went wrong. Please try again.", fields: data?.fields };
        router.refresh();
        return { ok: true, data };
      } catch {
        return { ok: false, error: "Check your connection and try again." };
      } finally {
        setSending(false);
      }
    },
    [router],
  );
  return { send, sending };
}
