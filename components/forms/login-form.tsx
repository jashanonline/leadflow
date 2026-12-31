"use client";

import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";

const MESSAGES: Record<string, string> = {
  CredentialsSignin: "The email or password is not correct.",
  TOO_MANY_TRIES: "Too many tries. Please wait 15 minutes and try again.",
};

export function LoginForm() {
  const router = useRouter();
  const password = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    const secret = String(data.get("password"));
    const missing = { email: email ? undefined : "Enter your email address.", password: secret ? undefined : "Enter your password." };
    setErrors(missing);
    setProblem("");
    if (missing.email || missing.password) {
      return event.currentTarget.querySelector<HTMLInputElement>(missing.email ? "#email" : "#password")?.focus();
    }
    setSending(true);
    try {
      const result = await signIn("credentials", { email, password: secret, redirect: false });
      if (result?.ok && !result.error) {
        router.replace("/dashboard");
        router.refresh();
        return;
      }
      setProblem(MESSAGES[result?.error ?? ""] ?? "The login did not work. Please try again.");
      password.current?.select();
    } catch {
      setProblem("We could not reach the server. Check your connection and try again.");
    }
    setSending(false);
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5" aria-label="Team login">
      {problem && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {problem}
        </p>
      )}
      <Field label="Email" name="email" type="email" autoComplete="username" maxLength={254} error={errors.email} />
      <Field
        ref={password}
        label="Password"
        name="password"
        type={visible ? "text" : "password"}
        autoComplete="current-password"
        className="pr-11"
        error={errors.password}
        action={
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {visible ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
          </button>
        }
      />
      <Button type="submit" size="lg" disabled={sending}>
        {sending && <LoaderCircle aria-hidden="true" className="animate-spin" />}
        {sending ? "Logging in" : "Log in"}
      </Button>
    </form>
  );
}
