// ESPEJO de entrenos-online/components/carga/pmc-chart.tsx — adaptado: mismo gráfico y mismos datos, con los tokens visuales de esta app (allí, los de shadcn). Un arreglo aquí debe llevarse allí (y al revés).
"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";
import { CifraAnimada } from "@/components/ui/cifra-animada";
import { EtiquetaDeGrafica, pct } from "@/components/ui/etiqueta-de-grafica";
import { useAnchoReal } from "@/components/ui/use-letra-de-grafica";
import { LECTURA, useLecturaQueSeVa } from "@/components/ui/chart-readout";
import { useEntraEnPantalla } from "@/components/ui/entra-en-pantalla";
import type { PmcPoint } from "@/lib/actividades/metrics";
import { periodoDelDia, type PeriodoDeLesion } from "@/lib/lesiones/para-el-atleta";

import styles from "./actividades.module.css";

/**
 * EL TEXTO DE LA GRÁFICA VA EN HTML (QA 9-nov, X-02: «leyenda ≈7 px»).
 *
 * El SVG lleva `preserveAspectRatio="none"` y una altura en px igual a la del
 * viewBox: la escala vertical es 1, pero el ANCHO se comprime (720 unidades en
 * ~326 px de móvil ⇒ glifos al 45 %). Ningún tamaño en unidades lo arregla, así
 * que los ejes van en una capa HTML encima (`EtiquetaDeGrafica`: x en % del
 * viewBox, y en px, que aquí coinciden con las unidades) y la leyenda, debajo
 * del dibujo, fuera del SVG. Letra `--fs-1` (12 px, en rem).
 */

/**
 * Fecha "YYYY-MM-DD" → etiqueta corta en es-ES. Parseo en UTC (no
 * `new Date(iso)` a secas): `p.date` es una fecha de calendario, no un
 * instante, y sin `timeZone: "UTC"` un atleta en UTC-N vería el día anterior.
 * Mismo patrón que `tituloDelDia` (`lib/athlete/vista-del-calendario.ts`).
 */
function formatPmcDate(iso: string, withYear = false): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  });
}

/**
 * La etiqueta del eje X (B-20): «12 ago» en español, no el «08-12» crudo; la
 * primera marca de un año distinto al de la primera lleva el año corto
 * («8 ene ’27»), para que el salto de diciembre a enero se lea.
 */
export function etiquetaDelEje(iso: string, anioDeLaPrimera: string): string {
  const corta = formatPmcDate(iso);
  const anio = iso.slice(0, 4);
  return anio !== anioDeLaPrimera ? `${corta} ’${anio.slice(2)}` : corta;
}

/** Una cifra tal cual llega, con coma decimal. */
const coma = (v: number) => String(v).replace(".", ",");

/** Una cifra con un decimal y coma, como el resto de la app («4,3», no «4.3»). */
export function unDecimal(v: number): string {
  return v.toFixed(1).replace(".", ",");
}

/**
 * El techo del eje de carga (B-20): lo que piden los datos con un 20 % de
 * aire, con suelo de 25 (antes, suelo fijo de 100: con un CTL de 4 las líneas
 * se aplastaban en el 4 % de abajo).
 */
export function techoDeCarga(maxDato: number): number {
  return Math.max(25, Math.ceil(maxDato * 1.2));
}

/** Descripción hablada de un día — la misma información que antes solo vivía
 * en el `<title>` nativo de la barra, ahora también como `aria-valuetext`. */
function describeDay(p: PmcPoint, isFuture: boolean): string {
  const sign = p.tsb >= 0 ? "+" : "";
  return `${formatPmcDate(p.date, true)}${isFuture ? " (plan)" : ""}. TSS ${coma(p.tss)}, CTL ${coma(p.ctl)}, ATL ${coma(p.atl)}, TSB ${sign}${coma(p.tsb)}.`;
}

interface TooltipPos {
  left: number;
  top: number;
  align: "left" | "center" | "right";
}

/**
 * Performance Management Chart (PMC) — gráfico inline SVG sin librería.
 *
 * Renderiza la curva CTL (fitness, 42d), ATL (fatiga, 7d) y barras diarias
 * de TSS. El eje secundario muestra TSB con un tinte verde/rojo.
 *
 * Client component — el único dato por día (TSS/CTL/ATL/TSB) se consulta con
 * el dedo: hay una capa de impacto invisible sobre TODO el área de dibujo
 * (mucho más grande que cada barra, que en el caso de 90+60 días mide ~1-2px
 * de ancho) que resuelve al día más cercano al toque/click. Tocar FIJA un
 * tooltip HTML; tocar fuera del gráfico lo suelta. El ratón sigue
 * funcionando por hover, sin click. El área es además un control de teclado
 * (`role="slider"`, flechas para moverse, Home/End a los extremos). El
 * `<title>` nativo por barra se conserva (accesibilidad residual) pero deja
 * de ser la única vía.
 *
 * Forecast (A3): si se pasa `forecast`, se concatena al histórico. Las
 * líneas futuras se pintan con stroke-dasharray, hay un sombreado de fondo
 * en la zona futura y un separador vertical "hoy".
 *
 * Movimiento (fase 4B): la primera vez que se ve, las barras de TSS crecen,
 * la CTL se dibuja y el TSB, la ATL y la proyección (discontinuas) aparecen
 * (`useEntraEnPantalla`); el globo aparece y se va con un fundido
 * (`useLecturaQueSeVa`) y CTL · ATL · TSB de la leyenda cuentan
 * (`CifraAnimada`).
 */
export function PmcChart({
  points,
  forecast,
  variant = "full",
  className,
  windowDays,
  lastActivityDate,
  lesiones,
}: {
  points: PmcPoint[];
  /** Proyección PMC a futuro (TSS planeado de assignments). */
  forecast?: PmcPoint[];
  /** "full" muestra ejes y leyenda; "mini" solo las dos líneas. */
  variant?: "full" | "mini";
  className?: string;
  /**
   * Nº de días de la ventana consultada por el caller (90 en /actividades, 28 en
   * el resumen de inicio). Opcional — solo cambia la redacción del mensaje
   * vacío ("en los últimos N días" vs. "en este periodo"). Sin este dato el
   * mensaje sigue siendo honesto, solo menos específico.
   */
  windowDays?: number;
  /**
   * Fecha ISO de la actividad más reciente del atleta en TODA su historia
   * (no solo dentro de la ventana de `points`). `null` = ya se comprobó que
   * nunca ha entrenado. `undefined` (default) = el caller todavía no pasa
   * este dato — el mensaje vacío entonces no afirma ni una cosa ni la otra.
   *
   * Sin esto, "Sin datos de carga todavía" le decía a un atleta con miles de
   * actividades (solo fuera de la ventana de 90 días) que nunca había
   * entrenado. Ver `docs/…` — el fetch de esta fecha vive fuera de este
   * fichero (`lib/actividades/metrics-sql.ts` / los `page.tsx` que llaman aquí).
   */
  lastActivityDate?: string | null;
  /** Los tramos de su lesión por etapa (`periodosDeLesion`): una banda; al tocar un día, su lesión y etapa. */
  lesiones?: readonly PeriodoDeLesion[];
}) {
  const histN = points.length;
  const futN = forecast?.length ?? 0;
  const all: PmcPoint[] = futN > 0 ? [...points, ...forecast!] : points;
  // La caja de la gráfica (puntero, tooltip) y su ancho real, que decide cuántas
  // fechas caben en el eje sin pisarse (ver `MIN_TICK_GAP`).
  const containerRef = useRef<HTMLDivElement | null>(null);
  const anchoReal = useAnchoReal(containerRef);

  // Geometría: usamos un viewBox fijo y dejamos que el SVG escale.
  const W = 720;
  const H = variant === "mini" ? 140 : 220;
  const padL = variant === "mini" ? 24 : 36;
  // 48 (antes 36) para que «TSB 0», que se dibuja FUERA del área a la derecha,
  // no se salga del viewBox al crecer la letra de 9 a 12.
  const padR = variant === "mini" ? 24 : 48;
  const padT = 12;
  const padB = variant === "mini" ? 18 : 32;

  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  // Escala X: una banda por punto.
  const n = all.length;
  const xStep = innerW / Math.max(1, n - 1);
  const xFor = (i: number) => padL + i * xStep;
  // Para barras: ancho fijo por banda.
  const barW = Math.max(1.5, (innerW / n) * 0.6);

  // Escala Y izquierda — TSS/CTL/ATL (0..maxLoad).
  const maxLoad = techoDeCarga(Math.max(0, ...all.map((p) => Math.max(p.tss, p.ctl, p.atl))));
  const yLoadFor = (v: number) =>
    padT + innerH - (v / maxLoad) * innerH;

  // Escala Y derecha — TSB simétrica.
  const maxAbsTsb = Math.max(
    25,
    ...all.map((p) => Math.abs(p.tsb)),
  );
  const yTsbFor = (v: number) =>
    padT + innerH / 2 - (v / maxAbsTsb) * (innerH / 2);

  // Los tramos de lesión, en índices de la serie (recortados a lo que se pinta).
  const fechas = all.map((p) => p.date);
  const bandas = (lesiones ?? []).flatMap((l) => {
    const i0 = fechas.findIndex((f) => f >= l.desde);
    if (i0 < 0) return [];
    let i1 = n - 1;
    if (l.hasta != null) {
      const fuera = fechas.findIndex((f) => f > l.hasta!);
      i1 = fuera < 0 ? n - 1 : fuera - 1;
    }
    return i1 >= i0 ? [{ l, i0, i1 }] : [];
  });

  // X del separador "hoy": último punto histórico.
  const todayX = xFor(histN - 1);

  const histPoints = all.slice(0, histN);
  const forecastBridge = futN > 0 ? all.slice(histN - 1) : [];

  // Histórico (sólido)
  const ctlPath = histPoints
    .map((p, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yLoadFor(p.ctl).toFixed(1)}`)
    .join(" ");
  const atlPath = histPoints
    .map((p, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yLoadFor(p.atl).toFixed(1)}`)
    .join(" ");

  // Forecast (dashed)
  const ctlFutPath = forecastBridge
    .map((p, i) => {
      const absIdx = histN - 1 + i;
      return `${i === 0 ? "M" : "L"}${xFor(absIdx).toFixed(1)},${yLoadFor(p.ctl).toFixed(1)}`;
    })
    .join(" ");
  const atlFutPath = forecastBridge
    .map((p, i) => {
      const absIdx = histN - 1 + i;
      return `${i === 0 ? "M" : "L"}${xFor(absIdx).toFixed(1)},${yLoadFor(p.atl).toFixed(1)}`;
    })
    .join(" ");

  // Área TSB como path cerrado contra la línea cero (cubre histórico + forecast).
  const tsbZero = yTsbFor(0);
  const tsbAreaPath = (() => {
    const top = all
      .map((p, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yTsbFor(p.tsb).toFixed(1)}`)
      .join(" ");
    return `${top} L${xFor(n - 1).toFixed(1)},${tsbZero.toFixed(1)} L${xFor(0).toFixed(1)},${tsbZero.toFixed(1)} Z`;
  })();

  // Etiquetas eje X cada ~7 días.
  const tickEvery = Math.max(1, Math.floor(n / 8));
  /**
   * «MM-DD» a 12 unidades mide 33.8 (medido en Geist); 44 deja aire.
   *
   * La última marca se fuerza siempre (`i === n - 1`) y casi nunca cae en el
   * múltiplo: con 90 puntos y paso 11 quedaban dos etiquetas a 7 unidades una
   * de otra, ilegibles ya con la letra a 9. Al subir a 12 se solapan del todo,
   * así que se reduce la CANTIDAD de marcas en vez de encoger el texto.
   */
  // Las etiquetas ya van en HTML a 12 px REALES (ver arriba): el hueco mínimo
  // entre dos es de 48 px de pantalla, pasado a unidades del viewBox con el
  // ancho medido (sin medir, el de un móvil de 390: ~340 px).
  // «12 ago» mide ~40 px a 12 px y «8 ene ’27» ~56; la última va alineada al
  // final (se extiende entera hacia la izquierda), así que entre dos marcas
  // hacen falta ~76 px. Sin medir, se supone el ancho más estrecho (320 →
  // ~250 px de gráfica): mejor menos fechas que pisadas (B-20).
  const MIN_TICK_GAP = (76 * W) / (anchoReal ?? 250);
  const xTicks = (() => {
    const candidates = all
      .map((p, i) => ({ i, p }))
      .filter(({ i }) => i % tickEvery === 0 || i === n - 1);
    // Barrido de derecha a izquierda: manda la última marca (es «hoy» o el
    // final de la proyección) y cae la vecina que se le echaría encima.
    const kept: typeof candidates = [];
    for (let k = candidates.length - 1; k >= 0; k--) {
      const c = candidates[k];
      const last = kept[kept.length - 1];
      if (!last || xFor(last.i) - xFor(c.i) >= MIN_TICK_GAP) kept.push(c);
    }
    return kept.reverse();
  })();

  // Ticks eje Y carga: 0, ~50, ~100, máx redondeado.
  const yTickValues = (() => {
    const step = maxLoad <= 50 ? 10 : maxLoad <= 100 ? 25 : maxLoad <= 200 ? 50 : 100;
    const ticks: number[] = [];
    for (let v = 0; v <= maxLoad; v += step) ticks.push(v);
    return ticks;
  })();

  // Leyenda numérica = último histórico (CTL/ATL/TSB de HOY). Fallback
  // defensivo: con `points` vacío (rama sin datos, más abajo) `histN` es 0 y
  // este acceso sería `undefined` — nunca se RENDERIZA en ese caso, pero se
  // CALCULA siempre (los hooks de abajo deben ir antes de cualquier return).
  const last: PmcPoint = points[histN - 1] ?? {
    date: "",
    tss: 0,
    ctl: 0,
    atl: 0,
    tsb: 0,
  };

  // -----------------------------------------------------------------------
  // Interacción táctil/ratón/teclado — capa de impacto sobre el área de
  // dibujo. Todos los hooks van ANTES del `return` de "sin datos" (reglas de
  // hooks: no pueden ser condicionales), por eso toda la geometría de arriba
  // se calcula incondicionalmente y con guardas (`Math.max(1, …)`, fallback
  // de `last`) para que nunca explote con `points=[]`.
  // -----------------------------------------------------------------------
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [pinnedIndex, setPinnedIndex] = useState<number | null>(null);
  const [tooltipPos, setTooltipPos] = useState<TooltipPos | null>(null);
  const claseDeEntrada = useEntraEnPantalla(containerRef, { pintada: points.length > 0 });

  // Hover (ratón) manda sobre el pin (tap/teclado) mientras dura; al salir el
  // ratón, si había algo fijado por tap/teclado, reaparece.
  const activeIndex = hoverIndex ?? pinnedIndex;
  // Posición X (unidades viewBox) del día activo, ya resuelta: se pasa como
  // dependencia PRIMITIVA al efecto de abajo en vez de `xFor` (una función
  // nueva cada render, que dispararía el efecto en cada render sin motivo y
  // que exhaustive-deps marcaría como dependencia inestable).
  const activeVbX = activeIndex !== null ? xFor(activeIndex) : null;

  // Reposiciona el tooltip HTML cuando cambia el día activo o el layout.
  useEffect(() => {
    function recompute() {
      if (activeVbX === null || n === 0) {
        setTooltipPos(null);
        return;
      }
      const svg = svgRef.current;
      const container = containerRef.current;
      if (!svg || !container) return;
      const svgRect = svg.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      if (svgRect.width === 0) return;
      const scaleX = svgRect.width / W;
      const TOOLTIP_W_ESTIMATE = 176;
      const rawLeft = svgRect.left - containerRect.left + activeVbX * scaleX;
      const containerWidth = containerRect.width;
      let align: TooltipPos["align"] = "center";
      if (rawLeft - TOOLTIP_W_ESTIMATE / 2 < 0) align = "left";
      else if (rawLeft + TOOLTIP_W_ESTIMATE / 2 > containerWidth) align = "right";
      setTooltipPos({
        left: rawLeft,
        top: svgRect.top - containerRect.top + 4,
        align,
      });
    }
    recompute();
    window.addEventListener("resize", recompute);
    return () => window.removeEventListener("resize", recompute);
  }, [activeVbX, n, W]);

  // Tap/click FUERA del gráfico suelta el pin — el otro gráfico de esta app
  // (StreamsChart) solo suelta al levantar el dedo DENTRO; aquí el pin
  // sobrevive a soltar el dedo y solo se cierra al tocar fuera.
  useEffect(() => {
    if (pinnedIndex === null) return;
    function handlePointerDownOutside(e: PointerEvent) {
      const container = containerRef.current;
      if (!container) return;
      if (e.target instanceof Node && !container.contains(e.target)) {
        setPinnedIndex(null);
      }
    }
    document.addEventListener("pointerdown", handlePointerDownOutside);
    return () => document.removeEventListener("pointerdown", handlePointerDownOutside);
  }, [pinnedIndex]);

  // El globo que se pinta: el del día activo o, mientras se va, el último.
  const globoDia = useLecturaQueSeVa(activeIndex);
  const globoPos = useLecturaQueSeVa(tooltipPos);

  if (points.length === 0) {
    const scope =
      typeof windowDays === "number" ? `en los últimos ${windowDays} días` : "en este periodo";
    let message: string;
    if (lastActivityDate === null) {
      message = "Sin datos de carga todavía. Sincroniza tu primera actividad para ver la curva.";
    } else if (lastActivityDate) {
      message = `Sin datos de carga ${scope}. Última actividad registrada el ${formatPmcDate(lastActivityDate, true)}.`;
    } else {
      message = `Sin datos de carga ${scope}.`;
    }
    return (
      <div
        className={cn(
          "rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-6 text-center text-sm text-[color:var(--color-fg-subtle)]",
          className,
        )}
      >
        {message}
      </div>
    );
  }

  // Día más cercano a una coordenada de cliente (misma idea que el
  // crosshair de StreamsChart, pero sin búsqueda binaria: aquí el paso entre
  // días es constante).
  function indexFromClientX(clientX: number): number {
    const svg = svgRef.current;
    if (!svg) return histN - 1;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return histN - 1;
    const ratio = W / rect.width;
    const vbX = (clientX - rect.left) * ratio;
    const clamped = Math.min(Math.max(vbX, padL), W - padR);
    const rawIndex = (clamped - padL) / xStep;
    return Math.min(n - 1, Math.max(0, Math.round(rawIndex)));
  }

  function moveActive(delta: number) {
    setHoverIndex(null);
    setPinnedIndex((cur) => {
      const base = cur ?? histN - 1;
      return Math.min(n - 1, Math.max(0, base + delta));
    });
  }

  const describedIndex = activeIndex ?? Math.max(0, histN - 1);
  const describedDay = all[describedIndex];
  // El día del globo que se PINTA: el activo o, mientras se va, el último.
  const globoIndex = globoDia.lectura;
  const globo = globoIndex !== null ? all[globoIndex] : null;
  const globoEsFuturo = globoIndex !== null && globoIndex >= histN;
  const globoLesion = globo && lesiones ? periodoDelDia(lesiones, globo.date) : null;
  const tooltipVisible = globoDia.visible && globoPos.visible;

  return (
    /* ESTA es la gráfica que peor lleva que la suelten, y por eso el techo de
     * 760px no es opcional aquí: el `preserveAspectRatio="none"` de abajo
     * combinado con una altura clavada en píxeles significa que el dibujo NO
     * escala, se ESTIRA. La escala vertical se queda en 1 pase lo que pase y la
     * horizontal crece con la caja: medido, a 1400px de ancho el estirón es de
     * 1,94× solo en X — letras al doble de ancho y trazos verticales al doble
     * de grosor mientras los horizontales siguen finos. Es el único fallo de
     * este rediseño que se ve a primera vista sin medir nada.
     *
     * Va en el div del `ref`, no en el `<svg>`: la posición del tooltip se
     * calcula contra el rectángulo de ESTE div, así que si la caja midiera
     * 1136 y el dibujo 760 el globo saldría desplazado del día que describe. */
    <div className={cn("relative", styles.grafica, claseDeEntrada, className)} ref={containerRef}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height: variant === "mini" ? 140 : 220 }}
        role="group"
        aria-label={`Curva de carga (PMC). CTL actual ${coma(last.ctl)}, ATL ${coma(last.atl)}, TSB ${coma(last.tsb)}.`}
      >
        {/* Tinte de TSB (debajo de todo) */}
        <defs>
          <clipPath id="pmc-clip-pos">
            <rect
              x={padL}
              y={padT}
              width={innerW}
              height={tsbZero - padT}
            />
          </clipPath>
          <clipPath id="pmc-clip-neg">
            <rect
              x={padL}
              y={tsbZero}
              width={innerW}
              height={padT + innerH - tsbZero}
            />
          </clipPath>
        </defs>
        {/* TSB positivo = fresco, TSB negativo = fatigado. Es SEMÁNTICA de
            estado, no color de métrica: van a los tokens de estado. */}
        <g opacity={0.18} {...ENTRA.area}>
          <path
            d={tsbAreaPath}
            fill="var(--color-success)"
            clipPath="url(#pmc-clip-pos)"
          />
          <path
            d={tsbAreaPath}
            fill="var(--color-danger)"
            clipPath="url(#pmc-clip-neg)"
          />
        </g>

        {/* Ejes carga (izquierda) */}
        {variant === "full" &&
          yTickValues.map((v) => (
            <g key={`yl-${v}`}>
              <line
                x1={padL}
                x2={W - padR}
                y1={yLoadFor(v)}
                y2={yLoadFor(v)}
                stroke="currentColor"
                strokeOpacity={v === 0 ? 0.35 : 0.1}
                strokeDasharray={v === 0 ? undefined : "2 3"}
              />
            </g>
          ))}

        {/* Línea cero del TSB (eje derecho) */}
        {variant === "full" && (
          <>
            <line
              x1={padL}
              x2={W - padR}
              y1={tsbZero}
              y2={tsbZero}
              stroke="currentColor"
              strokeOpacity={0.25}
              strokeDasharray="2 4"
            />
          </>
        )}

        {/* Sombreado de la zona futura (forecast). */}
        {futN > 0 && (
          <rect
            x={todayX}
            y={padT}
            width={Math.max(0, W - padR - todayX)}
            height={innerH}
            fill="currentColor"
            opacity={0.04}
          />
        )}

        {/* Los tramos de lesión: una banda por etapa (más marcada cuanto más aguda) y su tira arriba. */}
        {bandas.map(({ l, i0, i1 }) => {
          const x = Math.max(padL, xFor(i0) - xStep / 2);
          const w = Math.max(1, Math.min(W - padR, xFor(i1) + xStep / 2) - x);
          const op = l.etapa === "aguda" ? 0.16 : l.etapa === "controlada" ? 0.11 : 0.07;
          return (
            <g key={`l-${l.injuryId}-${l.desde}`} data-lesion-banda={l.etapa}>
              <rect x={x} y={padT} width={w} height={innerH} fill="var(--color-lesion)" opacity={op} />
              <rect x={x} y={padT} width={w} height={4} fill="var(--color-lesion)" opacity={0.85} />
            </g>
          );
        })}

        {/* Barras TSS diarias (histórico + forecast plan en opacidad menor) */}
        {all.map((p, i) => {
          if (p.tss <= 0) return null;
          const isFuture = i >= histN;
          const y = yLoadFor(p.tss);
          const h = padT + innerH - y;
          return (
            <rect
              key={`b-${p.date}-${i}`}
              {...ENTRA.barra}
              x={xFor(i) - barW / 2}
              y={y}
              width={barW}
              height={Math.max(1, h)}
              fill="currentColor"
              opacity={isFuture ? 0.10 : 0.22}
            >
              {/* Un solo string, no varios hijos JSX: React 19 vacía
                  silenciosamente cualquier <title> (HTML o SVG) cuyos
                  `children` sean un array — con hijos sueltos como antes,
                  esto renderizaba `<title></title>`, es decir, SIN texto.
                  El `<title>` nativo llevaba tiempo sin decir nada a nadie,
                  ni con ratón ni con lector de pantalla. */}
              <title>{`${formatPmcDate(p.date, true)}${isFuture ? " (plan)" : ""} — TSS ${coma(p.tss)} · CTL ${coma(p.ctl)} · ATL ${coma(p.atl)} · TSB ${coma(p.tsb)}`}</title>
            </rect>
          );
        })}

        {/* CTL histórico */}
        <path
          {...ENTRA.linea}
          d={ctlPath}
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {/* ATL histórico = fatiga aguda. Comparte tinta con el TSB negativo
            por coherencia (las dos cosas dicen «fatiga») y con la convención
            CTL/ATL que el atleta ya trae de TrainingPeaks. */}
        <path
          {...ENTRA.area}
          d={atlPath}
          fill="none"
          stroke="var(--color-danger)"
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray="3 2"
        />

        {/* Forecast (dashed) */}
        {futN > 0 && (
          <>
            <path
              {...ENTRA.area}
              d={ctlFutPath}
              fill="none"
              stroke="var(--color-brand)"
              strokeWidth={2}
              strokeOpacity={0.85}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray="4 3"
            />
            <path
              {...ENTRA.area}
              d={atlFutPath}
              fill="none"
              stroke="var(--color-danger)"
              strokeWidth={1.5}
              strokeOpacity={0.85}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray="4 3"
            />
            {/* Separador "hoy" */}
            <line
              x1={todayX}
              x2={todayX}
              y1={padT}
              y2={padT + innerH}
              stroke="currentColor"
              strokeOpacity={0.45}
              strokeDasharray="2 2"
            />
          </>
        )}

        {/* Guía vertical del día activo (tap/hover/teclado). */}
        {activeIndex !== null && (
          <line
            x1={xFor(activeIndex)}
            x2={xFor(activeIndex)}
            y1={padT}
            y2={padT + innerH}
            stroke="var(--color-brand)"
            strokeOpacity={0.6}
            strokeWidth={1.5}
            pointerEvents="none"
          />
        )}

        {/*
         * Capa de impacto — cubre TODO el área de dibujo (no cada barra: con
         * 90+60 días cada banda mide ~2px de ancho en un móvil de 326px,
         * imposible de tocar con precisión). Al tocar/hacer click resuelve
         * al día MÁS CERCANO, así que no hace falta acertar el píxel.
         * También es el control de teclado (`role="slider"`, flechas).
         */}
        <rect
          x={padL}
          y={padT}
          width={innerW}
          height={innerH}
          fill="transparent"
          tabIndex={0}
          role="slider"
          aria-orientation="horizontal"
          aria-label="Explorar carga por día"
          aria-valuemin={0}
          aria-valuemax={Math.max(0, n - 1)}
          aria-valuenow={describedIndex}
          aria-valuetext={describedDay ? describeDay(describedDay, describedIndex >= histN) : undefined}
          className="cursor-pointer"
          style={{ touchAction: "manipulation" }}
          onMouseMove={(e) => setHoverIndex(indexFromClientX(e.clientX))}
          onMouseLeave={() => setHoverIndex(null)}
          onClick={(e) => setPinnedIndex(indexFromClientX(e.clientX))}
          onFocus={() => setPinnedIndex((cur) => cur ?? histN - 1)}
          onBlur={() => setPinnedIndex(null)}
          onKeyDown={(e) => {
            switch (e.key) {
              case "ArrowLeft":
                e.preventDefault();
                moveActive(-1);
                break;
              case "ArrowRight":
                e.preventDefault();
                moveActive(1);
                break;
              case "Home":
                e.preventDefault();
                setHoverIndex(null);
                setPinnedIndex(0);
                break;
              case "End":
                e.preventDefault();
                setHoverIndex(null);
                setPinnedIndex(n - 1);
                break;
              case "Escape":
                setHoverIndex(null);
                setPinnedIndex(null);
                break;
              default:
                break;
            }
          }}
        />
      </svg>

      {/* Ejes en HTML, encima del dibujo y del mismo alto (ver arriba). La
          carga, a la izquierda y apoyada SOBRE su línea (dentro del área: el
          margen izquierdo del viewBox son 16 px en el móvil); «TSB 0», a la
          derecha; las fechas, bajo el eje. */}
      {variant === "full" && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0" style={{ height: H }}>
          {yTickValues.map((v) => (
            <EtiquetaDeGrafica key={`yl-${v}`} left={pct(padL + 4, W)} top={`${yLoadFor(v) - 2}px`} horizontal="inicio" vertical="encima">
              {v}
            </EtiquetaDeGrafica>
          ))}
          <EtiquetaDeGrafica left="100%" top={`${tsbZero - 2}px`} horizontal="fin" vertical="encima">
            TSB 0
          </EtiquetaDeGrafica>
          {futN > 0 && (
            <EtiquetaDeGrafica left={pct(todayX + 4, W)} top={`${padT + 2}px`} horizontal="inicio" vertical="debajo">
              hoy
            </EtiquetaDeGrafica>
          )}
          {xTicks.map(({ i, p }, k) => (
            <EtiquetaDeGrafica
              key={`xt-${p.date}`}
              left={pct(xFor(i), W)}
              top={`${H - padB + 6}px`}
              // Los de los extremos, hacia dentro: centrados se saldrían.
              horizontal={k === 0 ? "inicio" : k === xTicks.length - 1 ? "fin" : "centro"}
              vertical="debajo"
            >
              {etiquetaDelEje(p.date, all[0]?.date.slice(0, 4) ?? "")}
            </EtiquetaDeGrafica>
          ))}
        </div>
      )}

      {/* Leyenda, en HTML y fuera del SVG. */}
      {variant === "full" && (
        <ul aria-hidden className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[length:var(--fs-1)] text-[color:var(--color-fg-muted)]">
          <li className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded-full bg-[color:var(--color-brand)]" />
            CTL
          </li>
          <li className="flex items-center gap-1.5">
            <span className="w-3.5 border-t-[1.5px] border-dashed border-[color:var(--color-danger)]" />
            ATL
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2 w-2.5 bg-current opacity-25" />
            TSS
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2 w-2.5 bg-[color:var(--color-success)] opacity-40" />
            TSB
          </li>
          {/* Lo que se dibuja y no tenía nombre (B-20): la zona del plan, a la
              derecha de «hoy», y la banda de la lesión. */}
          {futN > 0 && (
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2.5 bg-current opacity-10" />
              Plan
            </li>
          )}
          {bandas.length > 0 && (
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2.5 border-t-2 border-[color:var(--color-lesion)] bg-[color:var(--color-lesion)]/15" />
              Lesión
            </li>
          )}
        </ul>
      )}

      {/* Tooltip HTML — visual únicamente (aria-hidden): el anuncio a lector
          de pantalla ya lo hace `aria-valuetext` del control de arriba. */}
      {globo && globoPos.lectura && (
        <div
          aria-hidden="true"
          data-visible={tooltipVisible}
          onAnimationEnd={(e) => {
            globoDia.alAcabar(e);
            globoPos.alAcabar(e);
          }}
          className={cn(
            LECTURA,
            "pointer-events-none absolute z-10 min-w-[9.5rem] rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-xs shadow-md",
          )}
          style={{
            left: globoPos.lectura.left,
            top: globoPos.lectura.top,
            transform:
              globoPos.lectura.align === "center"
                ? "translateX(-50%)"
                : globoPos.lectura.align === "right"
                  ? "translateX(-100%)"
                  : "translateX(0)",
          }}
        >
          <div className="mb-1 flex items-center justify-between gap-3">
            <span className="font-semibold text-[color:var(--color-fg)]">
              {formatPmcDate(globo.date)}
            </span>
            {globoEsFuturo && (
              <span className="rounded-full bg-[color:var(--color-surface-2)] px-1.5 py-0.5 text-[0.75rem] font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
                plan
              </span>
            )}
          </div>
          {globoLesion && (
            <div className="mb-1 font-medium" style={{ color: "var(--color-lesion)" }}>
              {globoLesion.zona} · {globoLesion.etapaEnPalabras}
            </div>
          )}
          <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5">
            <dt className="text-[color:var(--color-fg-muted)]">TSS</dt>
            <dd className="text-right font-medium text-[color:var(--color-fg)]">
              {coma(globo.tss)}
            </dd>
            <dt className="font-medium" style={{ color: "var(--color-brand)" }}>
              CTL
            </dt>
            <dd className="text-right font-medium" style={{ color: "var(--color-brand)" }}>
              {coma(globo.ctl)}
            </dd>
            <dt className="font-medium" style={{ color: "var(--color-danger)" }}>
              ATL
            </dt>
            <dd className="text-right font-medium" style={{ color: "var(--color-danger)" }}>
              {coma(globo.atl)}
            </dd>
            <dt className="text-[color:var(--color-fg-muted)]">TSB</dt>
            <dd
              className="text-right font-medium"
              style={{
                color: globo.tsb >= 0 ? "var(--color-success)" : "var(--color-danger)",
              }}
            >
              {globo.tsb >= 0 ? "+" : ""}
              {coma(globo.tsb)}
            </dd>
          </dl>
        </div>
      )}

      {variant === "full" && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[color:var(--color-fg-subtle)]">
          <span>
            CTL{" "}
            <b className="text-[color:var(--color-fg)]">
              <CifraAnimada texto={unDecimal(last.ctl)} clave="pmc-ctl" />
            </b>
          </span>
          <span>
            ATL{" "}
            <b className="text-[color:var(--color-fg)]">
              <CifraAnimada texto={unDecimal(last.atl)} clave="pmc-atl" />
            </b>
          </span>
          <span>
            TSB{" "}
            {/* Mismo par semántico que el tinte del área: fresco / fatigado.
                `text-emerald-600` y `text-red-600` eran valores fijos de la
                paleta de Tailwind, ciegos al tema y ajenos a los tokens. */}
            <b
              className={
                last.tsb >= 0
                  ? "text-[color:var(--color-success-text)]"
                  : "text-[color:var(--color-danger-text)]"
              }
            >
              <CifraAnimada texto={`${last.tsb >= 0 ? "+" : ""}${unDecimal(last.tsb)}`} clave="pmc-tsb" />
            </b>
          </span>
        </div>
      )}
    </div>
  );
}
