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
 * de sesión al aire libre resaltados. UNA rejilla para «Próximos días» de
 * «Hoy» (`proximos-dias.tsx`) y para el selector de la vista completa
 * (`vista-del-tiempo.tsx`, con el día `seleccionado`). Cada día es un enlace a
 * la vista completa en ese día; en la propia vista, `alElegir` cambia el día
 * en el cliente sin navegar (la URL la cambia quien elige). Las cifras, de
 * `resumen-del-dia.ts`. Sin hooks: vale en servidor y en cliente.
 */
export function DiasDelTiempo({
  dias,
  hoy,
  conSesion,
  seleccionado = null,
  consulta = "",
  alElegir,
}: {
  dias: readonly ResumenDelDia[];
  hoy: string;
  /** Fechas con alguna sesión pendiente al aire libre. */
  conSesion: ReadonlySet<string>;
  /** En la vista completa, el día que se está viendo. */
  seleccionado?: string | null;
  /** Lo que se arrastra en el enlace de cada día en la vista completa (`?sitio=…`). */
  consulta?: string;
  /** En la vista completa: cambiar de día sin navegar. */
  alElegir?: (fecha: string) => void;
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
          alElegir={alElegir}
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
  alElegir,
}: {
  r: ResumenDelDia;
  hoy: string;
  conSesion: boolean;
  elegido: boolean;
  consulta: string;
  alElegir?: (fecha: string) => void;
}) {
  const e = etiquetasDelDia(r.fecha);
  const nombre = `${r.fecha === hoy ? "Hoy, " : ""}${e.larga}`;
  return (
    <li className={styles.diaItem}>
      <Link
        href={`/tiempo/${r.fecha}${consulta}`}
        transitionTypes={alElegir ? undefined : IR_AL_DETALLE}
        prefetch={alElegir ? false : undefined}
        scroll={false}
        onClick={
          alElegir
            ? (ev) => {
                // Un clic normal cambia el día aquí; con modificadores, el enlace de siempre.
                if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
                ev.preventDefault();
                alElegir(r.fecha);
              }
            : undefined
        }
        className={`pulsable ${styles.diaDelTiempo}`}
        data-sesion={conSesion || undefined}
        data-llueve={r.llueve || undefined}
        data-elegido={elegido || undefined}
        aria-current={elegido ? "date" : undefined}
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
