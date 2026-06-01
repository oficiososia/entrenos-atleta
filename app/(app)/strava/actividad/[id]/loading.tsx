import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <Skeleton className="mb-4 h-4 w-24" />
      <Skeleton className="mb-6 h-32 w-full" />
      <Skeleton className="mb-6 h-[200px] w-full" />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-[300px] w-full" />
    </div>
  );
}
