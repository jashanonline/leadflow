import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="grid gap-4">
      <Skeleton className="h-10 w-full max-w-xl" />
      <Skeleton className="h-[34rem] rounded-xl" />
    </div>
  );
}
