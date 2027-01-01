import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TeamView } from "@/components/dashboard/team-view";
import { requireUser } from "@/lib/session";
import { listTeam } from "@/lib/team";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/dashboard");
  return <TeamView members={await listTeam()} userId={user.id} />;
}
