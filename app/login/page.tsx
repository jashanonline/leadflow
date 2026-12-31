import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms/login-form";
import { Logo } from "@/components/logo";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Team login" };

export default async function LoginPage() {
  if (await getUser()) redirect("/dashboard");
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-5 py-8 sm:px-10">
        <Link href="/" className="inline-flex w-fit items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to homepage
        </Link>
        <div className="m-auto w-full max-w-sm py-12">
          <Logo />
          <h1 className="mt-8 text-3xl font-semibold tracking-tight">Team login</h1>
          <p className="mt-2 mb-8 text-muted-foreground">For team members only. An administrator creates your account.</p>
          <LoginForm />
        </div>
      </div>
      <div className="hidden items-end bg-primary p-14 lg:flex">
        <p className="max-w-lg text-5xl leading-[1.08] font-semibold tracking-[-0.03em] text-white">Capture leads. Track progress. Automate follow-ups.</p>
      </div>
    </main>
  );
}
