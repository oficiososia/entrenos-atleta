import { Sunrise, Sunset } from "lucide-react";

import type { CurvaDeTemperatura, HoraDelTiempo, MarcaDeLuz } from "@/lib/meteo/tiempo-de-la-sesion";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";

import { IconoDelTiempoVista } from "./icono-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * LA TIRA POR HORAS de la tarjeta del tiempo (`tarjeta-del-tiempo.tsx`), con
 * los retoques del 1-nov-2026:
 *   · una RAYA FINA encima de las horas secas (no el bloque verde entero);
 *   · por celda, la hora y el icono, y el % de lluvia SOLO si llueve;
 *   · la temperatura como CURVA debajo, con la máxima y la mínima escritas;
 *   · el amanecer y el atardecer marcados con una línea y su hora.
 *
 * Todo llega hecho de `vistaDelTiempo` (`lib/meteo/tiempo-de-la-sesion.ts`);
 * aquí solo se pinta. Sin hooks propios: vale en servidor y en cliente (la
 * fila deslizable es un componente de cliente). El lienzo tiene el ancho de
 * las celdas (44 px como mínimo): en el móvil se desplaza en horizontal DENTRO
 * de la tarjeta, en la fila común (`DesplazableHorizontal`: desvanecido y
 * flechas por donde hay más horas, pulido 9-nov-2026); en el iPad reparte el
 * ancho y no hay flechas.
 */

/** Alto de la curva (px) y su margen arriba/abajo para que quepan las cifras. */
const ALTO_CURVA = 46;
const MARGEN_CURVA = 15;
const ANCHO_CELDA = 100;

/** Una curva suave (Catmull-Rom a Bézier) por los puntos. */
function curvaSuave(pts: ReadonlyArray<{ x: number; y: number }>): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`;
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

export function TiraPorHoras({
  horas,
  curva,
  marcasDeLuz,
}: {
  horas: readonly HoraDelTiempo[];
  curva: CurvaDeTemperatura | null;
  marcasDeLuz: readonly MarcaDeLuz[];
}) {
  const n = horas.length;
  if (n === 0) return null;
  const temps = horas.map((h) => h.temperaturaC);
  const tMax = Math.max(...temps);
  const tMin = Math.min(...temps);
  const rango = tMax - tMin || 1;
  const yDe = (t: number) => MARGEN_CURVA + (1 - (t - tMin) / rango) * (ALTO_CURVA - 2 * MARGEN_CURVA);
  const pts = horas.map((h, i) => ({ x: i * ANCHO_CELDA + ANCHO_CELDA / 2, y: yDe(h.temperaturaC) }));
  const extremos = curva
    ? [
        { ...curva.max, arriba: true },
        ...(curva.min.i !== curva.max.i ? [{ ...curva.min, arriba: false }] : []),
      ]
    : [];

  return (
    <DesplazableHorizontal etiqueta="Hora a hora" anteriores="Ver horas anteriores" siguientes="Ver horas siguientes">
      <div className={styles.tiraLienzo} style={{ "--celdas": n } as React.CSSProperties}>
        <ol className={styles.tira}>
          {horas.map((h) => (
            <li
              key={h.clave}
              className={styles.hora}
              data-seca={h.seca || undefined}
              data-llueve={h.llueve || undefined}
              aria-label={h.etiqueta}
            >
              <span className={styles.horaEtiqueta} aria-hidden>
                {h.hora}
              </span>
              <IconoDelTiempoVista icono={h.icono} className={styles.icono} />
              <span className={styles.lluvia} aria-hidden>
                {h.lluvia ?? "\u00a0"}
              </span>
            </li>
          ))}
        </ol>
        <div className={styles.curva} aria-hidden>
          <svg viewBox={`0 0 ${n * ANCHO_CELDA} ${ALTO_CURVA}`} preserveAspectRatio="none" className={styles.curvaSvg}>
            <path d={curvaSuave(pts)} className={styles.curvaTrazo} vectorEffect="non-scaling-stroke" />
          </svg>
          {extremos.map((e) => (
            <span
              key={e.arriba ? "max" : "min"}
              className={styles.curvaCifra}
              data-arriba={e.arriba || undefined}
              // En la primera o la última celda, la cifra no se centra: se saldría del lienzo.
              data-borde={e.i === 0 ? "inicio" : e.i === n - 1 ? "fin" : undefined}
              style={{ left: `${((e.i + 0.5) / n) * 100}%`, top: `${(pts[e.i].y / ALTO_CURVA) * 100}%` }}
            >
              {e.texto}
            </span>
          ))}
        </div>
        {marcasDeLuz.map((m) => {
          const Icono = m.tipo === "amanecer" ? Sunrise : Sunset;
          return (
            <span
              key={m.tipo}
              className={styles.marcaDeLuz}
              style={{ left: `${m.posicion * 100}%` }}
              aria-label={`${m.tipo === "amanecer" ? "Amanece" : "Anochece"} a las ${m.hora}`}
              role="img"
            >
              <span className={styles.marcaDeLuzTexto} aria-hidden>
                <Icono className={styles.marcaDeLuzIcono} />
                {m.hora}
              </span>
            </span>
          );
        })}
      </div>
    </DesplazableHorizontal>
  );
}
