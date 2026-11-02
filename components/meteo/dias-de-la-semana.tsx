import Link from "next/link";

import { etiquetaDelResumen, type ResumenDelDia } from "@/lib/meteo/resumen-del-dia";
import { etiquetasDelDia } from "@/lib/meteo/vista-del-dia";

import { IconoDelTiempoColor } from "./icono-del-tiempo";
import styles from "./vista-del-tiempo.module.css";

/**
 * LOS SIETE DÍAS EN LISTA (encargo 6, 2-nov-2026), como en las apps del
 * tiempo: por fila, el día, el icono con el % de lluvia SOLO si llueve
 * (`resumen-del-dia.ts`), la mínima, una barra de rango mín→máx RELATIVA A LA
 * SEMANA (pintada con el degradado de frío a calor de esas temperaturas; hoy,
 * con un punto en la de ahora) y la máxima. Los días con sesión al aire libre
 * llevan un punto. Tocar uno cambia la vista a ese día en el cliente
 * (`alElegir`, sin navegar); con modificadores, el enlace de siempre.
 *
 * Sin hooks. «Próximos días» de «Hoy» sigue con su rejilla (`dias-del-tiempo.tsx`).
 */

/** La escala de color de la temperatura (°C → color), de frío a calor. */
const ESCALA: readonly [number, string][] = [
  [-4, "#9db8ff"],
  [4, "#6fd0ff"],
  [10, "#62e2c4"],
  [16, "#c5e45c"],
  [22, "#ffd23f"],
  [28, "#ff9b3d"],
  [34, "#ff5d4d"],
];

function colorDe(t: number): string {
  if (t <= ESCALA[0][0]) return ESCALA[0][1];
  for (let i = 1; i < ESCALA.length; i++) {
    const [t1, c1] = ESCALA[i];
    const [t0, c0] = ESCALA[i - 1];
    if (t <= t1) {
      const p = Math.round(((t - t0) / (t1 - t0)) * 100);
      return `color-mix(in oklab, ${c1} ${p}%, ${c0})`;
    }
  }
  return ESCALA[ESCALA.length - 1][1];
}

export function DiasDeLaSemana({
  dias,
  hoy,
  conSesion,
  seleccionado,
  consulta,
  alElegir,
}: {
  dias: readonly { resumen: ResumenDelDia; ahoraC: number | null }[];
  hoy: string;
  conSesion: ReadonlySet<string>;
  seleccionado: string;
  /** `?sitio=…` del enlace de cada día. */
  consulta: string;
  alElegir: (fecha: string) => void;
}) {
  const minimo = Math.min(...dias.map((d) => d.resumen.minC));
  const maximo = Math.max(...dias.map((d) => d.resumen.maxC));
  const rango = maximo - minimo || 1;
  const pct = (t: number) => ((t - minimo) / rango) * 100;

  return (
    <ol className={styles.dias}>
      {dias.map(({ resumen: r, ahoraC }) => {
        const e = etiquetasDelDia(r.fecha);
        const esHoy = r.fecha === hoy;
        const sesion = conSesion.has(r.fecha);
        const elegido = r.fecha === seleccionado;
        const desde = pct(r.minC);
        const hasta = pct(r.maxC);
        return (
          <li key={r.fecha}>
            <Link
              href={`/tiempo/${r.fecha}${consulta}`}
              prefetch={false}
              scroll={false}
              onClick={(ev) => {
                if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
                ev.preventDefault();
                alElegir(r.fecha);
              }}
              className={`pulsable ${styles.dia}`}
              data-elegido={elegido || undefined}
              aria-current={elegido ? "date" : undefined}
              aria-label={`${etiquetaDelResumen(r, `${esHoy ? "Hoy, " : ""}${e.larga}`)}${sesion ? ", con sesión al aire libre" : ""}`}
            >
              <span className={styles.diaNombre} aria-hidden>
                {esHoy ? "Hoy" : e.corta.replace(/^(\S+)/, (x) => NOMBRE_CORTO[x] ?? x)}
                {sesion && <span className={styles.diaSesion} />}
              </span>
              <span className={styles.diaCielo} aria-hidden>
                <IconoDelTiempoColor icono={r.icono} className={styles.diaIcono} />
                {r.llueve && r.probLluviaPct != null && <span className={styles.diaLluvia}>{Math.round(r.probLluviaPct)} %</span>}
              </span>
              <span className={styles.diaMin} aria-hidden>
                {Math.round(r.minC)}°
              </span>
              <span className={styles.diaRango} aria-hidden>
                <span
                  className={styles.diaTramo}
                  style={{
                    left: `${desde}%`,
                    width: `${Math.max(hasta - desde, 4)}%`,
                    background: `linear-gradient(90deg, ${colorDe(r.minC)}, ${colorDe(r.maxC)})`,
                  }}
                />
                {esHoy && ahoraC != null && (
                  <span className={styles.diaAhora} style={{ left: `${Math.min(100, Math.max(0, pct(ahoraC)))}%` }} />
                )}
              </span>
              <span className={styles.diaMax} aria-hidden>
                {Math.round(r.maxC)}°
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** «L» → «Lun»: la inicial de `etiquetasDelDia` alargada para la lista. */
const NOMBRE_CORTO: Record<string, string> = { L: "Lun", M: "Mar", X: "Mié", J: "Jue", V: "Vie", S: "Sáb", D: "Dom" };
