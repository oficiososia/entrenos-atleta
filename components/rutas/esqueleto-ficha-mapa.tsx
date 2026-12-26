import type { CSSProperties } from "react";

import { CLASE_LISTA, FilaDeAjustesEsqueleto } from "@/components/cuenta/lista-de-ajustes";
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
 * tiene la MISMA forma que la ficha real —misma tarjeta, mismo radio, misma
 * fila de texto— y saca la altura del mapa de `ALTO_MAPA`, la constante que
 * usa el propio mapa. Con eso deja de haber una cifra que mantener a mano, y
 * el hueco sigue a la ficha también en tablet y en escritorio, donde el mapa
 * ya no mide 220px sino lo que dé su proporción.
 */
export function EsqueletoFichaMapa() {
  return (
    <div
      aria-hidden
      // La misma tarjeta lisa que las fichas reales (la lista del kit de
      // Ajustes, 23-dic-2026): el mapa a sangre y una fila debajo.
      className={CLASE_LISTA}
    >
      {/* `rounded-none`: las esquinas las redondea la tarjeta con su
          `overflow-hidden`, igual que hace con el mapa de verdad. */}
      <Skeleton className={cn(ALTO_MAPA, "w-full rounded-none")} />
      {/* La fila de la ficha: el nombre, la distancia a la derecha y una línea. */}
      {/* `--sepx` a 0: el filete de encima va de lado a lado, como el mapa. */}
      <div style={{ "--sepx": "0px" } as CSSProperties}>
        <FilaDeAjustesEsqueleto conCuadrado={false} ancho="38%" conDetalle />
      </div>
    </div>
  );
}
