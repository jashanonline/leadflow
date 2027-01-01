import type { Metadata } from "next";
import Link from "next/link";
import { UnsubscribeForm } from "@/components/forms/unsubscribe-form";
import { Logo } from "@/components/logo";
import { readToken } from "@/lib/links";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false }, referrer: "no-referrer" };

export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-5 py-12">
      <Link href="/" aria-label="LeadFlow home" className="w-fit"><Logo /></Link>
      <h1 className="text-3xl font-semibold tracking-tight">Unsubscribe</h1>
      {readToken("unsubscribe", token) ? <UnsubscribeForm token={token} /> : <p className="text-lg text-muted-foreground">This link is not complete. Please open it from the email again.</p>}
    </main>
  );
}
