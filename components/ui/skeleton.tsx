import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Caja gris de carga, con el brillo que la cruza (`.esqueleto` en
 * `app/globals.css`; quieta con reduced-motion). La usan los `loading.tsx` y
 * los esqueletos de cada pantalla (`hoy-skeleton.tsx`, …).
 */
export function Skeleton({
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "esqueleto rounded-md bg-[color:var(--color-surface-2)]",
        className,
      )}
      aria-hidden
      {...rest}
    />
  );
}

/** Skeleton específico para tarjetas de entreno / actividad. */
export function CardSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
      <div className="mb-3 flex items-center gap-3">
        <Skeleton className="size-10 rounded-lg" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="mb-1.5 h-3 w-full last:mb-0" />
      ))}
    </div>
  );
}
