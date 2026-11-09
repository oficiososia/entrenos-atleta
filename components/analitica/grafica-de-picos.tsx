// ESPEJO de entrenos-online/components/carga/grafica-de-picos.tsx — adaptado: la misma gráfica, con los tokens visuales de esta app (allí, los de shadcn) y la serie comparada debajo y discontinua. Un arreglo aquí debe llevarse allí (y al revés).
import { ChartReadout, type LecturaDePunto } from "@/components/ui/chart-readout";
import { EntradaDeGrafica } from "@/components/ui/entra-en-pantalla";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";

/**
 * LA GRÁFICA DE PICOS — la de «Peaks» de TrainingPeaks: el mejor valor por
 * duración o distancia sobre un eje X LOGARÍTMICO, como ÁREA rellena, y otro
 * periodo encima si se compara. SVG propio con el mismo sistema que el PMC y
 * la curva de potencia de antes: alto fijo, ancho estirado
 * (`preserveAspectRatio="none"` con `vector-effect`), ejes y puntos en HTML
 * (nada sale deformado), y `ChartReadout` para la lectura EXACTA al pasar el
 * ratón o al tocar y arrastrar el dedo (iPad).
 *
 * No sabe de vatios ni de ritmos: recibe las series ya alineadas con `xs`, el
 * eje Y y cómo escribir cada valor. Un eje `invertido` pone el valor MENOR
 * arriba (el ritmo: más rápido, más alto) y el área baja hasta el ritmo más
 * lento.
 *
 * Lo pinta `components/analitica/picos-del-atleta.tsx` (en el cliente). Sin estado propio.
 * Adaptado: la serie comparada (el histórico) va DEBAJO y discontinua.
 *
 * Movimiento (fase 4B, solo en esta app): la primera vez que se ve, cada
 * serie (área y línea) aparece con un fundido (`EntradaDeGrafica`). No se
 * dibuja con `stroke-dashoffset` porque el trazo lleva
 * `vector-effect="non-scaling-stroke"`, y con él Chromium no respeta
 * `pathLength` (ver `ENTRA` en `lib/ui/entrada-en-pantalla.ts`). El panel de
 * picos remonta la gráfica con cada periodo: la clave (`testId`) evita que
 * repita la entrada; ese cambio ya lo lleva el fundido del panel.
 *
 * Amanecer (2-nov-2026, solo en esta app, no se lleva al espejo): el área en
 * degradado hacia el eje y un punto al final de la curva de ahora.
 */

const ALTO = 280;
const ARRIBA = 10;
const ABAJO = 270;
const ANCHO = 1000;

export interface SerieDePicos {
  /** Nombre corto para la lectura («Histórico», «Año»). */
  nombre: string;
  /** La leyenda con sus fechas («Mejor histórico · 1 nov 2024 – 20 oct 2026»). */
  leyenda: string;
  color: string;
  /** Un valor por cada `xs` (`null` = sin dato a esa duración o distancia). */
  valores: ReadonlyArray<number | null>;
  /** El día (`start_date_local`) de cada valor. */
  dias: ReadonlyArray<string | null>;
}

export interface EjeDePicos {
  valores: readonly number[];
  min: number;
  max: number;
  /** El valor menor arriba (ritmo). */
  invertido?: boolean;
  formato: (v: number) => string;
}

function fmtDia(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });
}

export function GraficaDePicos({
  xs,
  etiquetaX,
  marcasX,
  series,
  eje,
  formatoValor,
  delta,
  ariaLabel,
  testId,
}: {
  /** Las duraciones o distancias, de menor a mayor. */
  xs: readonly number[];
  etiquetaX: (x: number) => string;
  /**
   * `soloAncho`: la etiqueta solo se escribe de 640px para arriba (la línea
   * de la marca sí). En el móvil, «21,1» y «42,2 km» quedan a ~40px y se pisan.
   */
  marcasX: ReadonlyArray<{ x: number; etiqueta: string; soloAncho?: boolean }>;
  /** La primera es la del periodo principal; la segunda, la comparada. */
  series: readonly SerieDePicos[];
  eje: EjeDePicos;
  formatoValor: (v: number) => string;
  /** La diferencia de la principal frente a la comparada, ya escrita. */
  delta?: (principal: number, comparado: number) => string;
  ariaLabel: string;
  testId: string;
}) {
  const lMin = Math.log10(xs[0]);
  const lMax = Math.log10(xs[xs.length - 1]);
  const xDe = (x: number) => (lMax === lMin ? ANCHO / 2 : ((Math.log10(x) - lMin) / (lMax - lMin)) * ANCHO);
  const rango = eje.max - eje.min || 1;
  const yDe = (v: number) => {
    const f = Math.min(1, Math.max(0, (v - eje.min) / rango));
    return eje.invertido ? ARRIBA + f * (ABAJO - ARRIBA) : ABAJO - f * (ABAJO - ARRIBA);
  };
  const NS = { vectorEffect: "non-scaling-stroke" as const };

  const conDato = (s: SerieDePicos) => xs.flatMap((x, i) => (s.valores[i] != null ? [{ x, v: s.valores[i]!, i }] : []));
  const trazo = (pts: Array<{ x: number; v: number }>) =>
    pts.map((p, k) => `${k === 0 ? "M" : "L"}${xDe(p.x).toFixed(2)},${yDe(p.v).toFixed(2)}`).join(" ");
  const area = (pts: Array<{ x: number; v: number }>) =>
    pts.length === 0 ? "" : `${trazo(pts)} L${xDe(pts.at(-1)!.x).toFixed(2)},${ABAJO} L${xDe(pts[0].x).toFixed(2)},${ABAJO} Z`;

  // Una lectura por cada x con algún dato.
  const indices = xs.map((_, i) => i).filter((i) => series.some((s) => s.valores[i] != null));
  const [principal, comparado] = series;
  const lecturas: LecturaDePunto[] = indices.map((i) => {
    const valores: Array<{ nombre: string; valor: string; color?: string }> = [];
    const ys: Array<{ y: number; color: string }> = [];
    for (const s of series) {
      const v = s.valores[i];
      if (v == null) continue;
      const dia = fmtDia(s.dias[i]);
      valores.push({ nombre: `${s.nombre}${dia ? ` · ${dia}` : ""}`, valor: formatoValor(v), color: s.color });
      ys.push({ y: yDe(v) / ALTO, color: s.color });
    }
    const a = principal?.valores[i];
    const b = comparado?.valores[i];
    if (delta && a != null && b != null) valores.push({ nombre: "Δ", valor: delta(a, b) });
    return { titulo: etiquetaX(xs[i]), valores, ys };
  });
  const xsLectura = indices.map((i) => xDe(xs[i]) / ANCHO);
  const fin = principal ? conDato(principal).at(-1) : undefined;

  return (
    <EntradaDeGrafica className="flex flex-col gap-2" data-testid={testId} clave={testId}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {series.map((s) => (
          <span key={s.leyenda} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ backgroundColor: s.color, opacity: 0.75 }} />
            <span className="text-[color:var(--color-fg-muted)]">{s.leyenda}</span>
          </span>
        ))}
      </div>

      <div className="flex">
        <div className="relative w-14 shrink-0 text-[0.75rem] text-[color:var(--color-fg-muted)]" style={{ height: ALTO }}>
          {eje.valores.map((v) => (
            <span key={v} className="absolute right-1.5 -translate-y-1/2 whitespace-nowrap" style={{ top: yDe(v) }}>
              {eje.formato(v)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <ChartReadout lecturas={lecturas} xs={xsLectura} marcoClassName="[&>svg]:block">
            <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none" className="w-full" style={{ height: ALTO }} role="img" aria-label={ariaLabel}>
              {eje.valores.map((v) => (
                <line key={`y${v}`} x1={0} x2={ANCHO} y1={yDe(v)} y2={yDe(v)} stroke="var(--color-border)" strokeWidth={0.75} {...NS} />
              ))}
              <line x1={0} x2={ANCHO} y1={ABAJO} y2={ABAJO} stroke="var(--color-border)" strokeWidth={1} {...NS} />
              {marcasX.map((m) => (
                <line key={`x${m.x}`} x1={xDe(m.x)} x2={xDe(m.x)} y1={ARRIBA} y2={ABAJO} stroke="var(--color-border)" strokeWidth={0.75} strokeDasharray="2 4" {...NS} />
              ))}
              {/* La comparada DEBAJO: aquí es el histórico, la referencia; lo de ahora se ve encima. */}
              {series.map((s, k) => ({ s, k })).reverse().map(({ s, k }) => {
                const pts = conDato(s);
                if (pts.length === 0) return null;
                const degradado = `${testId}-area-${k}`;
                return (
                  <g key={s.leyenda} data-serie={k === 0 ? "principal" : "comparado"} {...ENTRA.area}>
                    {/* Amanecer: el área se desvanece hacia el eje, más suave que el relleno plano. */}
                    <defs>
                      <linearGradient id={degradado} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor={s.color} stopOpacity={k === 0 ? 0.42 : 0.22} />
                        <stop offset="1" stopColor={s.color} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <path d={area(pts)} fill={`url(#${degradado})`} />
                    <path d={trazo(pts)} fill="none" stroke={s.color} strokeWidth={k === 0 ? 2.25 : 1.5} strokeDasharray={k === 0 ? undefined : "5 4"} {...NS} />
                  </g>
                );
              })}
            </svg>
          </ChartReadout>
          {/* El punto final de la curva de ahora, en HTML para que no salga
              deformado (el SVG se estira). */}
          {fin ? (
            <span
              aria-hidden
              {...ENTRA.area}
              className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[color:var(--color-bg)]"
              style={{ left: `${(xDe(fin.x) / ANCHO) * 100}%`, top: yDe(fin.v), backgroundColor: principal?.color }}
            />
          ) : null}
          <div className="relative h-5 text-[0.75rem] text-[color:var(--color-fg-muted)]">
            {marcasX.map((m) => (
              <span
                key={m.x}
                className={`absolute top-1 whitespace-nowrap ${m.soloAncho ? "hidden sm:inline" : ""} ${xDe(m.x) <= 0 ? "" : xDe(m.x) >= ANCHO ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: `${(xDe(m.x) / ANCHO) * 100}%` }}
              >
                {m.etiqueta}
              </span>
            ))}
          </div>
        </div>
      </div>
    </EntradaDeGrafica>
  );
}
