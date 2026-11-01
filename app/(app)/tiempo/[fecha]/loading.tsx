import { Skeleton } from "@/components/ui/skeleton";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";

/**
 * Estado de CARGA de la vista completa del tiempo: la forma de lo que pinta
 * `page.tsx` —el «‹ Hoy», el título, la fila de sitios, los siete días, la
 * cabecera del día y las horas—, para que no herede el esqueleto de otra
 * pantalla.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Page>
        <Skeleton className="-mt-3 mb-1 h-11 w-24 rounded-[var(--radius-md)]" />
        <Skeleton className="mb-4 h-9 w-40" />
        <Skeleton className="mb-4 h-11 w-full max-w-[420px] rounded-full" />
        <Skeleton className="mb-3.5 h-[124px] max-w-[1000px] rounded-xl" />
        <Skeleton className="mb-3.5 h-[150px] max-w-[1000px] rounded-xl" />
        <Skeleton className="h-[360px] max-w-[1000px] rounded-xl" />
        <span className="sr-only" role="status">
          Cargando el tiempo…
        </span>
      </Page>
    </Pantalla>
  );
}
