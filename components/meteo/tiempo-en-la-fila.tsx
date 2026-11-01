import { Wind } from "lucide-react";

import { vientoCorto, type ResumenDelDia } from "@/lib/meteo/resumen-del-dia";

import { IconoDelTiempoVista } from "./icono-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * El tiempo de un día en la fila de la semana del calendario
 * (`components/calendario/dias.tsx`): icono · máx/mín · % (y el viento si es
 * fuerte), en una línea a la derecha. Lo que dice lo cuenta el nombre accesible
 * del día (`etiquetaDelResumen`), así que aquí todo es `aria-hidden`.
 */
export function TiempoEnLaFila({ r }: { r: ResumenDelDia }) {
  return (
    <span className={styles.fila} data-llueve={r.llueve || undefined} aria-hidden>
      <IconoDelTiempoVista icono={r.icono} className={styles.filaIcono} />
      <span>
        <span className={styles.filaMax}>{Math.round(r.maxC)}°</span>
        <span className={styles.filaMin}>/{Math.round(r.minC)}°</span>
      </span>
      {/* El % solo si ese día llueve, como en «Próximos días». */}
      {r.llueve && r.probLluviaPct != null ? (
        <span className={styles.filaLluvia}>{Math.round(r.probLluviaPct)} %</span>
      ) : null}
      {r.viento && (
        <span className={styles.filaViento}>
          <Wind className="size-3.5" />
          {vientoCorto(r.viento)}
        </span>
      )}
    </span>
  );
}
