import { CardSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <Skeleton className="mb-6 h-8 w-32" />
      <Skeleton className="mb-6 h-20 w-full" />
      <Skeleton className="mb-6 h-32 w-full" />
      <Skeleton className="mb-3 h-4 w-48" />
      <div className="flex flex-col gap-3">
        <CardSkeleton rows={2} />
        <CardSkeleton rows={2} />
        <CardSkeleton rows={2} />
      </div>
    </div>
  );
}
