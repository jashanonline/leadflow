import type { Metadata } from "next";
import { PasswordForm } from "@/components/dashboard/password-form";
import { ROLE_LABELS } from "@/lib/constants";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div className="grid max-w-2xl gap-6">
      <section className="rounded-xl border bg-card p-6 shadow-sm">
        <h2 className="mb-4 font-semibold">Your details</h2>
        <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-y-3 text-sm [&_dd]:break-words [&_dt]:text-muted-foreground">
          <dt>Name</dt><dd>{user.name}</dd>
          <dt>Email</dt><dd>{user.email}</dd>
          <dt>Role</dt><dd>{ROLE_LABELS[user.role]}</dd>
        </dl>
      </section>
      <section className="rounded-xl border bg-card p-6 shadow-sm">
        <h2 className="mb-4 font-semibold">Change password</h2>
        <PasswordForm email={user.email} />
      </section>
    </div>
  );
}
