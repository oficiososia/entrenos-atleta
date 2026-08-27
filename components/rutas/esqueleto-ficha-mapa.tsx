import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { ALTO_MAPA } from "./mapa-bucle";

/**
 * Hueco reservado mientras se trazan las rutas o se buscan los tramos.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ EXISTE ESTE FICHERO EN VEZ DE DOS `<Skeleton>` SUELTOS
 * ─────────────────────────────────────────────────────────────────────────
 * Los dos buscadores de `/tramos` reservaban su hueco a ojo y con cifras
 * distintas: `buscador-rutas.tsx` pedía 280px de alto y `buscador-tramos.tsx`
 * 260, para una ficha cuyo mapa medía 220 y cuyo bloque de texto añade otros
 * ~90. O sea que ninguno de los dos acertaba —uno se quedaba corto por 30px y
 * el otro por 50—, y el contenido daba un salto al llegar. **Ese salto existía
 * ya en el móvil**, así que arreglarlo no es cosa del rediseño de escritorio:
 * es un fallo que llevaba ahí desde el primer día.
 *
 * La cura no es cuadrar el mapa con el esqueleto sino al revés: el esqueleto
 * tiene la MISMA forma que la ficha real —mismo borde, mismo radio, mismo
 * bloque de texto— y saca la altura del mapa de `ALTO_MAPA`, la constante que
 * usa el propio mapa. Con eso deja de haber una cifra que mantener a mano, y
 * el hueco sigue a la ficha también en tablet y en escritorio, donde el mapa
 * ya no mide 220px sino lo que dé su proporción.
 */
export function EsqueletoFichaMapa() {
  return (
    <div
      aria-hidden
      className={cn(
        "overflow-hidden rounded-xl border border-[color:var(--color-border)]",
        "bg-[color:var(--color-surface)] shadow-sm",
      )}
    >
      {/* `rounded-none`: las esquinas las redondea la tarjeta con su
          `overflow-hidden`, igual que hace con el mapa de verdad. */}
      <Skeleton className={cn(ALTO_MAPA, "w-full rounded-none")} />
      <div className="flex flex-col gap-2 p-4">
        {/* La cifra grande de la ficha (`text-lg`) y su fila de insignias. */}
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-5 w-44" />
      </div>
    </div>
  );
}
