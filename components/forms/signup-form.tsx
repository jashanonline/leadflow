"use client";

import { CalendarPlus, CircleCheck, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { fieldErrors, leadSchema, type FieldErrors } from "@/lib/validation";

const NETWORK_ERROR = "We could not reach the server. Check your connection and try again.";

/** An ad or a newsletter can link to this page with ?utm_source=google&utm_campaign=spring. */
function campaign() {
  const params = new URLSearchParams(window.location.search);
  return { utmSource: params.get("utm_source") ?? undefined, utmCampaign: params.get("utm_campaign") ?? undefined };
}

export function SignupForm() {
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLHeadingElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  const [name, setName] = useState("");
  const [booking, setBooking] = useState<string | null>(null);

  useEffect(() => {
    if (name) done.current?.focus();
  }, [name]);

  function showErrors(next: FieldErrors) {
    setErrors(next);
    const first = ["name", "email", "phone"].find((field) => next[field]);
    if (first) form.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setProblem("");
    const parsed = leadSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) return showErrors(fieldErrors(parsed.error));
    setErrors({});
    setSending(true);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...parsed.data, ...campaign() }),
      });
      const body = await response.json().catch(() => null);
      if (response.ok) {
        setBooking(body?.booking ?? null);
        return setName(parsed.data.name.split(/\s+/)[0]);
      }
      if (body?.fields) showErrors(body.fields);
      else setProblem(body?.error ?? "Something went wrong. Please try again.");
    } catch {
      setProblem(NETWORK_ERROR);
    } finally {
      setSending(false);
    }
  }

  if (name) {
    return (
      <div className="grid justify-items-start gap-3">
        <CircleCheck aria-hidden="true" className="size-9 text-success" />
        <h2 ref={done} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
          You are on the list, {name}
        </h2>
        <p className="text-muted-foreground">Your welcome email is on its way. In this demo it goes to a local test inbox, not to a real address.</p>
        {booking && <Button asChild><a href={`/book/${booking}`}><CalendarPlus aria-hidden="true" /> Choose a time for your call</a></Button>}
        <Button variant="outline" onClick={() => setName("")}>
          Sign up someone else
        </Button>
      </div>
    );
  }

  const clear = (field: string) => () => errors[field] && setErrors({ ...errors, [field]: undefined });
  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-4" aria-label="Get early access">
      <Field label="Full Name" name="name" autoComplete="name" placeholder="Alex Morgan" maxLength={80} error={errors.name} onChange={clear("name")} />
      <Field label="Email Address" name="email" type="email" autoComplete="email" placeholder="alex@example.test" maxLength={254} error={errors.email} onChange={clear("email")} />
      <Field label="Phone Number" name="phone" type="tel" autoComplete="tel" placeholder="(555) 555-0142" maxLength={30} error={errors.phone} onChange={clear("phone")} />
      {problem && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {problem}
        </p>
      )}
      <Button type="submit" size="lg" disabled={sending}>
        {sending && <LoaderCircle aria-hidden="true" className="animate-spin" />}
        {sending ? "Signing you up" : "Get Early Access"}
      </Button>
      <p className="text-sm text-muted-foreground">This is a demo. Please use made-up details.</p>
    </form>
  );
}
