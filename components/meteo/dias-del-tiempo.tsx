import "server-only";

import Link from "next/link";
import { Wind } from "lucide-react";

import { weekdayIndex } from "@/lib/athlete/agenda";
import { etiquetaDelResumen, vientoCorto, type ResumenDelDia } from "@/lib/meteo/resumen-del-dia";
import { DIA_LARGO, INICIALES } from "@/components/calendario/labels";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";

import { IconoDelTiempoVista } from "./icono-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * LOS SIETE DÍAS DEL TIEMPO en una rejilla de 7 columnas (día, icono, máxima,
 * mínima, % de lluvia SOLO si llueve y el viento si es fuerte), con los días
 * de sesión al aire libre resaltados. UNA rejilla para «Próximos días» de
 * «Hoy» (`proximos-dias.tsx`) y para el selector de la vista completa
 * (`app/(app)/tiempo/[fecha]/page.tsx`, con el día `seleccionado`). Cada día
 * abre la vista completa en ese día. Las cifras, de `resumen-del-dia.ts`.
 */
export function DiasDelTiempo({
  dias,
  hoy,
  conSesion,
  seleccionado = null,
  consulta = "",
}: {
  dias: readonly ResumenDelDia[];
  hoy: string;
  /** Fechas con alguna sesión pendiente al aire libre. */
  conSesion: ReadonlySet<string>;
  /** En la vista completa, el día que se está viendo. */
  seleccionado?: string | null;
  /** Lo que se arrastra al cambiar de día en la vista completa (`?sitio=…`). */
  consulta?: string;
}) {
  return (
    <ol className={styles.dias}>
      {dias.map((r) => (
        <DiaDelTiempo
          key={r.fecha}
          r={r}
          hoy={hoy}
          conSesion={conSesion.has(r.fecha)}
          elegido={r.fecha === seleccionado}
          consulta={consulta}
        />
      ))}
    </ol>
  );
}

function DiaDelTiempo({
  r,
  hoy,
  conSesion,
  elegido,
  consulta,
}: {
  r: ResumenDelDia;
  hoy: string;
  conSesion: boolean;
  elegido: boolean;
  consulta: string;
}) {
  const i = weekdayIndex(r.fecha);
  const numero = Number(r.fecha.slice(8, 10));
  const nombre = `${r.fecha === hoy ? "Hoy, " : ""}${DIA_LARGO[i]} ${numero}`;
  return (
    <li className={styles.diaItem}>
      <Link
        href={`/tiempo/${r.fecha}${consulta}`}
        transitionTypes={IR_AL_DETALLE}
        scroll={false}
        className={`pulsable ${styles.diaDelTiempo}`}
        data-sesion={conSesion || undefined}
        data-llueve={r.llueve || undefined}
        data-elegido={elegido || undefined}
        aria-current={elegido ? "date" : undefined}
        aria-label={`${etiquetaDelResumen(r, nombre)}${conSesion ? ", con sesión al aire libre" : ""}`}
      >
        <span className={styles.diaEtiqueta} aria-hidden>
          {INICIALES[i]} {numero}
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
