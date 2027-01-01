import type { Metadata } from "next";
import Link from "next/link";
import { BookingForm } from "@/components/forms/booking-form";
import { Logo } from "@/components/logo";
import { listSlots, nextCall } from "@/lib/booking";
import { readToken } from "@/lib/links";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Book a call", robots: { index: false }, referrer: "no-referrer" };

export default async function BookPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const id = readToken("book", token);
  const lead = id && (await prisma.lead.findUnique({ where: { id }, select: { name: true } }));
  const [{ slots, settings }, call] = lead ? await Promise.all([listSlots(), nextCall(id)]) : [{ slots: [], settings: null }, null];
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-6 px-5 py-12">
      <Link href="/" aria-label="LeadFlow home" className="w-fit"><Logo /></Link>
      <h1 className="text-3xl font-semibold tracking-tight">{call ? "Your call with LeadFlow" : "Book a call with LeadFlow"}</h1>
      {!lead ? (
        <p className="text-lg text-muted-foreground">This link is not complete. Please open it from the email again.</p>
      ) : !settings!.enabled && !call ? (
        <p className="text-lg text-muted-foreground">Calls can not be booked online at the moment. We will contact you.</p>
      ) : (
        <>
          {!call && <p className="text-lg text-muted-foreground">Hi {lead.name.split(/\s+/)[0]}, choose a time that suits you. The call takes {settings!.minutes} minutes.</p>}
          <BookingForm token={token} slots={slots} call={call && { startsAt: call.startsAt.toISOString(), minutes: call.minutes }} />
        </>
      )}
    </main>
  );
}
