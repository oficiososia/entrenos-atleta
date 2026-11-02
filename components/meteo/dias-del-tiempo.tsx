import Link from "next/link";
import { Wind } from "lucide-react";

import { etiquetaDelResumen, vientoCorto, type ResumenDelDia } from "@/lib/meteo/resumen-del-dia";
import { etiquetasDelDia } from "@/lib/meteo/vista-del-dia";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";

import { IconoDelTiempoVista } from "./icono-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * LOS SIETE DÍAS DEL TIEMPO en una rejilla de 7 columnas (día, icono, máxima,
 * mínima, % de lluvia SOLO si llueve y el viento si es fuerte), con los días
 * de sesión al aire libre resaltados: «Próximos días» de «Hoy»
 * (`proximos-dias.tsx`). Cada día es un enlace a la vista «El tiempo» en ese
 * día (que tiene su propia lista, `dias-de-la-semana.tsx`, desde el encargo 6).
 * Las cifras, de `resumen-del-dia.ts`. Sin hooks: vale en servidor y en cliente.
 */
export function DiasDelTiempo({
  dias,
  hoy,
  conSesion,
}: {
  dias: readonly ResumenDelDia[];
  hoy: string;
  /** Fechas con alguna sesión pendiente al aire libre. */
  conSesion: ReadonlySet<string>;
}) {
  return (
    <ol className={styles.dias}>
      {dias.map((r) => (
        <DiaDelTiempo key={r.fecha} r={r} hoy={hoy} conSesion={conSesion.has(r.fecha)} />
      ))}
    </ol>
  );
}

function DiaDelTiempo({ r, hoy, conSesion }: { r: ResumenDelDia; hoy: string; conSesion: boolean }) {
  const e = etiquetasDelDia(r.fecha);
  const nombre = `${r.fecha === hoy ? "Hoy, " : ""}${e.larga}`;
  return (
    <li className={styles.diaItem}>
      <Link
        href={`/tiempo/${r.fecha}`}
        transitionTypes={IR_AL_DETALLE}
        scroll={false}
        className={`pulsable ${styles.diaDelTiempo}`}
        data-sesion={conSesion || undefined}
        data-llueve={r.llueve || undefined}
        aria-label={`${etiquetaDelResumen(r, nombre)}${conSesion ? ", con sesión al aire libre" : ""}`}
      >
        <span className={styles.diaEtiqueta} aria-hidden>
          {e.corta}
        </span>
        <IconoDelTiempoVista icono={r.icono} className={styles.diaIcono} />
        <span className={styles.diaMax} aria-hidden>
          {Math.round(r.maxC)}°
        </span>
        <span className={styles.diaMin} aria-hidden>
          {Math.round(r.minC)}°
        </span>
        {/* El % solo si ese día llueve (deja de repetirse «0 %»). */}
        <span className={styles.diaLluvia} aria-hidden>
          {r.llueve && r.probLluviaPct != null ? `${Math.round(r.probLluviaPct)} %` : "\u00a0"}
        </span>
        {r.viento && (
          <span className={styles.diaViento} aria-hidden>
            <Wind className={styles.diaVientoIcono} />
            {vientoCorto(r.viento)}
          </span>
        )}
      </Link>
    </li>
  );
}
