import type { Metadata } from "next";
import { BoardView } from "@/components/dashboard/board-view";
import { getBoard } from "@/lib/leads";
import { requireUser } from "@/lib/session";
import { listOwners } from "@/lib/team";
import { leadQuerySchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Pipeline" };

export default async function PipelinePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const query = leadQuerySchema.parse(await searchParams);
  const [board, owners] = await Promise.all([getBoard(query, user.id), listOwners()]);
  return <BoardView board={board} owners={owners} userName={user.name} isAdmin={user.role === "ADMIN"} query={query} />;
}
