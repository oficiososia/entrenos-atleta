"use client";

import { usePathname } from "next/navigation";

import { CardSkeleton, Skeleton } from "@/components/ui/skeleton";
import { HoySkeleton } from "@/components/hoy/hoy-skeleton";

/**
 * Esqueleto del grupo (app).
 *
 * Este fichero cubre la página «Hoy» Y las rutas del grupo que no traen su
 * propio `loading.tsx` (/ajustes, /zonas). Por eso mira la ruta: la silueta de
 * «Hoy» es muy específica —tarjeta de semana, tira de siete días, hero— y
 * enseñarla en /ajustes sería peor que no enseñar nada. Es un componente de
 * cliente solo por `usePathname()`; no carga datos ni tiene estado.
 *
 * El grueso del tiempo de espera de «Hoy» lo cubre el `<Suspense>` de
 * `page.tsx`, que pinta el MISMO `HoySkeleton`: así el salto entre el
 * esqueleto de navegación y el de datos es invisible.
 */
export default function Loading() {
  const pathname = usePathname();

  if (pathname === "/") return <HoySkeleton />;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <Skeleton className="mb-4 h-8 w-48" />
      <Skeleton className="mb-6 h-32 w-full" />
      <div className="flex flex-col gap-3">
        <CardSkeleton rows={3} />
        <CardSkeleton rows={3} />
        <CardSkeleton rows={2} />
      </div>
    </div>
  );
}
