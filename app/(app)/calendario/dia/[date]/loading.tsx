import { Skeleton } from "@/components/ui/skeleton";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";

/**
 * Estado de CARGA del detalle de un día.
 *
 * Sin este fichero heredaba el de `calendario/loading.tsx`: al entrar en un día
 * se veía un instante el esqueleto de la SEMANA (cabecera con flechas, selector
 * y lista de días) deslizándose como si fuera el detalle. Aquí, la forma de lo
 * que pinta `page.tsx`: el «‹ Calendario», el título con la fecha y una tarjeta
 * de sesión.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Page>
        <Skeleton className="-mt-3 mb-1 h-11 w-32 rounded-[var(--radius-md)]" />
        <Skeleton className="mb-5 h-9 w-64" />
        <Skeleton className="h-[420px] rounded-xl" />
        <span className="sr-only" role="status">
          Cargando el día…
        </span>
      </Page>
    </Pantalla>
  );
}
