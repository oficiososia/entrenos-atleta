import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-8 w-44" />
      </div>
      <Skeleton className="mb-2 h-4 w-full" />
      <div className="flex flex-col gap-1">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="grid grid-cols-[repeat(7,minmax(0,1fr))_80px] gap-1">
            {Array.from({ length: 8 }).map((_, j) => (
              <Skeleton key={j} className="h-[120px]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
