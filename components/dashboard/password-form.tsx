"use client";

import { LoaderCircle } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import type { FieldErrors } from "@/lib/validation";

export function PasswordForm({ email }: { email: string }) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const { current, password, again } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setProblem("");
    setErrors({});
    if (password !== again) return setErrors({ again: "The two new passwords are not the same." });
    setSending(true);
    try {
      const response = await fetch("/api/account/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current, password }) });
      const body = await response.json().catch(() => null);
      if (response.status === 401) return router.replace("/login");
      if (!response.ok) return body?.fields ? setErrors(body.fields) : setProblem(body?.error ?? "Something went wrong. Please try again.");
      // The change ended every session, this one too, so start a new one here.
      const login = await signIn("credentials", { email, password, redirect: false });
      if (!login?.ok || login.error) return router.replace("/login");
      form.reset();
      toast.success("Your password is changed. Other devices are logged out.");
      router.refresh();
    } catch {
      setProblem("Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Change password" className="grid max-w-sm gap-4">
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <Field label="Current password" name="current" type="password" autoComplete="current-password" error={errors.current} />
      <Field label="New password (at least 12 characters)" name="password" type="password" autoComplete="new-password" error={errors.password} />
      <Field label="New password again" name="again" type="password" autoComplete="new-password" error={errors.again} />
      {problem && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{problem}</p>}
      <Button type="submit" disabled={sending} className="justify-self-start">{sending && <LoaderCircle aria-hidden="true" className="animate-spin" />} Change password</Button>
    </form>
  );
}
