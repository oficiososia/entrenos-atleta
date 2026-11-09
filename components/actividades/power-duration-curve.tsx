// ESPEJO de entrenos-online/components/carga/power-duration-curve.tsx — adaptado: mismo gráfico y mismos datos, con los tokens visuales de esta app (allí, los de shadcn). Un arreglo aquí debe llevarse allí (y al revés).
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { LineChart } from "lucide-react";

import { cn } from "@/lib/utils";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";
import { EmptyState } from "@/components/ui/empty-state";
import { LECTURA, useLecturaQueSeVa } from "@/components/ui/chart-readout";
import { useEntraEnPantalla } from "@/components/ui/entra-en-pantalla";
import type { MmpPoint } from "@/lib/actividades/mmp";
import {
  evalPdc,
  type FitQuality,
  type PdcModel,
} from "@/lib/actividades/power-duration";

import styles from "./actividades.module.css";

/**
 * Curva Power-Duration con modelo Monod-Scherrer superpuesto — client component.
 *
 * - Scatter de los puntos MMP (5s..1h) en eje X log-scale, eje Y watts.
 * - Línea del modelo `P(t) = CP + W'/t` evaluada en 50 puntos log-spaced
 *   entre 60s y 1800s (rango válido del modelo).
 * - Sidebar con CP, W', mFTP, R² y badge de calidad de ajuste.
 * - Banner CTA si `currentFtp` está y el drift modelo↔actual supera ±3%.
 *
 * Interacción: cada punto del scatter mide ~5px de diámetro (WIDTH=560 en un
 * contenedor móvil de ~326px), muy por debajo de cualquier diana táctil. En
 * vez de agrandar cada círculo (se solaparían: el hueco mínimo entre puntos
 * en escala log ronda los 13 unidades de viewBox, ~7.5px), hay una capa de
 * impacto invisible sobre TODO el área de dibujo que resuelve al punto más
 * cercano al toque/click — igual que en `pmc-chart.tsx`. Tocar FIJA el
 * tooltip; tocar fuera lo suelta. El ratón sigue funcionando por hover. La
 * misma capa es un control de teclado (`role="slider"`, flechas). El
 * `<title>` nativo por punto se conserva pero deja de ser la única vía.
 *
 * Movimiento (fase 4B): la primera vez que se ve, los puntos y el modelo
 * (discontinuo) aparecen con un fundido (`useEntraEnPantalla`); el globo
 * aparece y se va con otro (`useLecturaQueSeVa`).
 */

const WIDTH = 560;
const HEIGHT = 280;
/**
 * 68 (antes 48). Medido en Geist: «1200W» a 18 unidades ocupa 60.2, y la
 * etiqueta va alineada a la derecha en `PAD_LEFT - 6`. Con 48 se salía del
 * viewBox por la izquierda en cuanto el atleta tiene un pico de sprint ≥950 W.
 */
const PAD_LEFT = 68;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 36;

/**
 * Texto de ejes en UNIDADES DE viewBox, no píxeles. El SVG es `w-full` sobre
 * un viewBox de 560, así que en móvil (columna de ~326 px) la escala real es
 * 0.58: el `fontSize="10"` que había aquí se veía a 5.8 px. A 18 unidades se
 * ve a 10.5 px, que ya es leíble con el móvil en la mano.
 *
 * FALLO MEDIDO EL 28-ago EN ESCRITORIO, Y POR QUÉ 18 DEJÓ DE BASTAR
 * ───────────────────────────────────────────────────────────────
 * Un viewBox escala TODO lo que dibuja —también el texto— con el ancho REAL
 * de la caja, y esa caja no tiene techo propio salvo el de `--layout-chart-
 * max` (760px, en `.grafica` de `actividades.module.css`). A 760px esas mismas 18
 * unidades salen a 24,4px: por ENCIMA del titular «Mis entrenos» (26px) y más
 * del doble del epígrafe (11px) — el rótulo más grande de toda la app, y por
 * accidente. La gráfica hermana (`mmp-curve-chart`) no lo sufre porque su
 * viewBox es 720 y su fuente 10 unidades, una combinación que por casualidad
 * no se dispara tanto; aquí sí hacía falta arreglarlo de verdad.
 *
 * LA CURA: una FUNCIÓN del ancho real, no una constante de viewBox
 * ──────────────────────────────────────────────────────────────
 * `fontAxisFor` despeja cuántas unidades de viewBox hacen falta para que el
 * texto SIGA saliendo a `FONT_AXIS_TARGET_PX` reales, sea cual sea el ancho
 * medido de la caja:
 *
 *   unidades = objetivo_px × WIDTH / ancho_real_px
 *
 * Con el objetivo en 12px (mitad de la banda 10-13 que pide el contrato): a
 * 444px de caja (la columna de la gráfica cuando SÍ hay ficha lateral, hacia
 * 1024-1280 de ventana) salen ~15,1 unidades → 12px reales; a 760px (el
 * techo) salen ~8,8 unidades → 12px reales también. Es una fórmula continua
 * a propósito, no un escalón de `@container`: vale para cualquier ancho
 * intermedio y no solo para los que alguien pensó en medir.
 *
 * POR QUÉ EL CORTE ES LA VENTANA Y NO LA CAJA
 * ─────────────────────────────────────────────
 * La invariante del móvil (CONTRATO §2) se define por VENTANA —por debajo de
 * 640px no se toca ni un píxel— y esta gráfica no vive dentro de un `<Deck>`
 * ni de un `<MainAside>`: cuelga suelta de `<Page>` con solo `CardContent`
 * (`p-4 sm:p-5`) alrededor, así que su ancho real puede llegar hasta ~576px
 * CON LA VENTANA TODAVÍA POR DEBAJO DE 640 (justo antes de que `<Page>` y la
 * tarjeta suban su relleno). Cortar por ancho de CAJA en vez de por ventana
 * metería la corrección DENTRO del propio móvil —a partir de cierto ancho de
 * teléfono grande ya "contaría" como ancho de escritorio— y movería un píxel
 * que el contrato prohíbe tocar. Cortando por
 * `matchMedia("(min-width: 640px)")`, que es el mismo eje que usa `<Page>`,
 * el móvil se queda exactamente como estaba sin excepción, y la fórmula solo
 * entra en juego donde el contrato SÍ deja mover algo.
 */
const FONT_AXIS_MOBILE = 18;
const FONT_AXIS_TARGET_PX = 12;
/** Suelo de seguridad: nunca menos legible que esto, aunque el ancho medido
 * sea 0 por un instante (primer render, antes de que dispare el
 * `ResizeObserver`). En la práctica no se alcanza — es una defensa, no un
 * valor que se vaya a ver en pantalla. */
const FONT_AXIS_MIN = 8;
/** Techo en el móvil: 12 px reales hasta en una caja de 300 px (12 × 560 / 300 = 22,4). */
const FONT_AXIS_MAX_MOVIL = 23;

/**
 * `containerWidthPx` llega de un `ResizeObserver` sobre la caja (`null`
 * mientras no se ha medido todavía) e `isDesktopViewport`, de
 * `matchMedia("(min-width: 640px)")`. Con la ventana por debajo de 640, o
 * mientras no hay medida, se devuelve la constante de móvil sin condición.
 */
function fontAxisFor(
  containerWidthPx: number | null,
  isDesktopViewport: boolean,
): number {
  if (!containerWidthPx) return FONT_AXIS_MOBILE;
  const scaled = (FONT_AXIS_TARGET_PX * WIDTH) / containerWidthPx;
  // QA 9-nov (X-02): en el móvil las 18 unidades fijas salían a ~10,5 px. Ahora
  // también allí se apunta a 12 px reales (≈20,6 unidades a 326 px; `PAD_LEFT`
  // = 68 sigue alojando «1000 W»). En escritorio, como antes, con techo de 18.
  const techo = isDesktopViewport ? FONT_AXIS_MOBILE : FONT_AXIS_MAX_MOVIL;
  return Math.min(techo, Math.max(FONT_AXIS_MIN, scaled));
}

const TICK_LABELS: Array<{ s: number; label: string }> = [
  { s: 5, label: "5s" },
  { s: 30, label: "30s" },
  { s: 60, label: "1m" },
  { s: 300, label: "5m" },
  { s: 1200, label: "20m" },
  { s: 3600, label: "1h" },
];

const MODEL_T_MIN = 60;
const MODEL_T_MAX = 1800;
const MODEL_SAMPLES = 50;

// Sin fallback hex: los tokens existen siempre, y un fallback solo sirve
// para que un valor se quede viejo sin que nadie se entere. Definidos a
// nivel de módulo (no dependen de `model`, solo de su tipo) para poder
// referenciarlos antes de que `model` esté descartado como no-null.
const QUALITY_COLOR: Record<FitQuality, string> = {
  good: "var(--color-success)",
  fair: "var(--color-warning)",
  poor: "var(--color-danger)",
};
const QUALITY_LABEL: Record<FitQuality, string> = {
  good: "Buen ajuste",
  fair: "Ajuste regular",
  poor: "Ajuste débil",
};

function fmtDuration(s: number): string {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}min`;
  return `${(s / 3600).toFixed(s % 3600 === 0 ? 0 : 1)}h`;
}

/** Descripción hablada de un punto — mismo contenido que el `<title>`
 * nativo, ahora también como `aria-valuetext` del control de teclado. */
function describePoint(p: MmpPoint): string {
  return `${fmtDuration(p.duration_s)}, ${p.max_watts} vatios${p.degraded ? " — aproximado, datos de menor resolución" : ""}.`;
}

interface TooltipPos {
  left: number;
  top: number;
  align: "left" | "center" | "right";
}

interface Props {
  mmp: MmpPoint[];
  model: PdcModel | null;
  /** FTP actual del atleta (athlete_physiology.ftp_watts) para detectar drift. */
  currentFtp?: number | null;
  /**
   * Disciplina de la curva. Solo cambia los textos de los empty states (bici vs
   * carrera). El modelo matemático es idéntico. Default: "cycling".
   */
  sport?: "cycling" | "running";
}

export function PowerDurationCurve({
  mmp,
  model,
  currentFtp,
  sport = "cycling",
}: Props) {
  const noDataDescription =
    sport === "running"
      ? "No hay carreras con potencia (p. ej. Stryd) en los últimos 90 días."
      : "No hay actividades de ciclismo con potencia en los últimos 90 días.";

  // Dominios — solo puntos con datos. Se calcula siempre (independiente de
  // `model`) porque los hooks de más abajo deben ser incondicionales; los
  // dos `return` de estado vacío llegan DESPUÉS de todos los hooks.
  const visible = mmp.filter((p) => p.max_watts > 0);

  const minDuration = Math.min(...visible.map((p) => p.duration_s), MODEL_T_MIN);
  const maxDuration = Math.max(...visible.map((p) => p.duration_s), MODEL_T_MAX);
  const maxWatts = Math.max(
    ...visible.map((p) => p.max_watts),
    model ? evalPdc(model, MODEL_T_MIN) : 0,
  );

  const logMin = Math.log10(minDuration);
  const logMax = Math.log10(maxDuration);
  const innerW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const yMax = Math.ceil(maxWatts / 50) * 50;

  function xOf(durationS: number): number {
    const t = (Math.log10(durationS) - logMin) / (logMax - logMin || 1);
    return PAD_LEFT + t * innerW;
  }
  function yOf(watts: number): number {
    const t = watts / (yMax || 1);
    return PAD_TOP + innerH - t * innerH;
  }

  // 50 puntos log-spaced para la línea del modelo (solo si hay modelo).
  const modelPathD = model
    ? (() => {
        const samples: string[] = [];
        const lo = Math.log10(MODEL_T_MIN);
        const hi = Math.log10(MODEL_T_MAX);
        const m = model;
        for (let i = 0; i < MODEL_SAMPLES; i++) {
          const lt = lo + ((hi - lo) * i) / (MODEL_SAMPLES - 1);
          const t = Math.pow(10, lt);
          const w = evalPdc(m, t);
          samples.push(
            `${i === 0 ? "M" : "L"} ${xOf(t).toFixed(1)} ${yOf(w).toFixed(1)}`,
          );
        }
        return samples.join(" ");
      })()
    : "";

  const yTickCount = 4;
  const yTicks: number[] = [];
  for (let i = 0; i <= yTickCount; i++) {
    yTicks.push(Math.round((yMax / yTickCount) * i));
  }

  // Drift vs. FTP actual.
  const drift =
    model && currentFtp != null && currentFtp > 0
      ? (model.mFtp - currentFtp) / currentFtp
      : null;
  const driftPct = drift != null ? Math.round(drift * 100) : null;
  const showDrift = drift != null && Math.abs(drift) > 0.03;

  // -----------------------------------------------------------------------
  // Interacción táctil/ratón/teclado. Hooks incondicionales (antes de los
  // `return` de estado vacío) — ver nota arriba sobre por qué `visible` y el
  // resto de geometría se calculan siempre, con guardas contra `model=null`.
  // -----------------------------------------------------------------------
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [pinnedIndex, setPinnedIndex] = useState<number | null>(null);
  const [tooltipPos, setTooltipPos] = useState<TooltipPos | null>(null);

  // Ancho real de `containerRef` (el mismo div que sirve de referencia al
  // puntero, ver el techo de 760px más abajo) y si la ventana está en el
  // tramo "no-móvil" del contrato. Los dos alimentan `fontAxisFor` — el
  // porqué completo, junto a esa función, arriba del fichero.
  const [containerWidthPx, setContainerWidthPx] = useState<number | null>(
    null,
  );
  const [isDesktopViewport, setIsDesktopViewport] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setContainerWidthPx(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const mql = window.matchMedia("(min-width: 640px)");
    const update = () => setIsDesktopViewport(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);

  const fontAxis = fontAxisFor(containerWidthPx, isDesktopViewport);

  const activeIndex = hoverIndex ?? pinnedIndex;
  const activePoint = activeIndex !== null ? (visible[activeIndex] ?? null) : null;
  // Posición (unidades viewBox) del punto activo, ya resuelta: se pasa como
  // dependencia PRIMITIVA al efecto (no `xOf`/`yOf`, que son funciones nuevas
  // en cada render y dispararían el efecto sin motivo).
  const activeVbX = activePoint ? xOf(activePoint.duration_s) : null;
  const activeVbY = activePoint ? yOf(activePoint.max_watts) : null;

  // Reposiciona el tooltip HTML cuando cambia el punto activo o el layout.
  useEffect(() => {
    function recompute() {
      if (activeVbX === null || activeVbY === null) {
        setTooltipPos(null);
        return;
      }
      const svg = svgRef.current;
      const container = containerRef.current;
      if (!svg || !container) return;
      const svgRect = svg.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      if (svgRect.width === 0) return;
      const scaleX = svgRect.width / WIDTH;
      const TOOLTIP_W_ESTIMATE = 168;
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
  }, [activeVbX, activeVbY]);

  // Tap/click FUERA del gráfico suelta el pin (no al levantar el dedo
  // DENTRO, que es el fallo que tiene StreamsChart en esta misma app).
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

  const claseDeEntrada = useEntraEnPantalla(containerRef, { pintada: model != null && visible.length > 0 });
  // El globo que se pinta: el del punto activo o, mientras se va, el último.
  const globoIndice = useLecturaQueSeVa(activeIndex);
  const globoPos = useLecturaQueSeVa(tooltipPos);

  if (!model) {
    return (
      <EmptyState
        icon={<LineChart className="size-6" aria-hidden />}
        title="Modelo no disponible"
        description="Necesitas al menos un esfuerzo máximo de 5min y otro de 20min recientes (no degradados) para modelar tu curva de potencia."
      />
    );
  }

  if (visible.length === 0) {
    return (
      <EmptyState
        icon={<LineChart className="size-6" aria-hidden />}
        title="Sin datos de potencia"
        description={noDataDescription}
      />
    );
  }

  // Punto más cercano a una coordenada de cliente — no hace falta acertar
  // el círculo de 4px, solo aproximarse en el eje X (escala log).
  function nearestIndexFromClientX(clientX: number): number {
    const svg = svgRef.current;
    if (!svg || visible.length === 0) return 0;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return 0;
    const ratio = WIDTH / rect.width;
    const vbX = (clientX - rect.left) * ratio;
    let best = 0;
    let bestDist = Infinity;
    visible.forEach((p, i) => {
      const d = Math.abs(xOf(p.duration_s) - vbX);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    return best;
  }

  function moveActive(delta: number) {
    setHoverIndex(null);
    setPinnedIndex((cur) => {
      const base = cur ?? 0;
      return Math.min(visible.length - 1, Math.max(0, base + delta));
    });
  }

  const describedIndex = activeIndex ?? 0;
  const globoPunto = globoIndice.lectura !== null ? (visible[globoIndice.lectura] ?? null) : null;
  const describedPoint = visible[describedIndex];

  return (
    /* Dos envoltorios y no uno, y no es un div de más por descuido: el de
     * fuera es el CONTENEDOR que se consulta y el de dentro la rejilla que
     * responde a esa consulta. Un elemento no puede preguntar por su propio
     * ancho —el ancho dependería de la respuesta— así que tienen que ser dos.
     *
     * Antes esto era `md:grid-cols-[1fr_220px]`: la ficha de la derecha se
     * abría en cuanto la VENTANA pasaba de 768px, sin enterarse de que la
     * gráfica podía estar viviendo dentro de una columna de 371px. Con la
     * barra lateral de escritorio puesta eso pasa constantemente. Ahora la
     * pregunta es «¿cuánto mido YO?» y no «¿cuánto mide la pantalla?». El
     * porqué largo y el cálculo del umbral están en `actividades.module.css`. */
    <div className={styles.consulta}>
      <div className={styles.partidoCurva}>
        {/* El techo de 760px va AQUÍ, en el div de referencia del puntero, y no
            en el `<svg>`: `nearestIndexFromClientX` y la posición del tooltip se
            calculan contra el rectángulo de este div, así que si el dibujo se
            quedara en 760 mientras la caja mide 900 el globo aparecería
            desplazado respecto al punto que describe. */}
        <div
          className={cn("relative flex flex-col gap-3", styles.grafica, claseDeEntrada)}
          ref={containerRef}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="w-full"
            role="group"
            aria-label="Curva de potencia con modelo Monod-Scherrer"
          >
            {/* Y grid */}
            {yTicks.map((w, i) => {
              const y = yOf(w);
              return (
                <g key={`y-${i}`}>
                  <line
                    x1={PAD_LEFT}
                    x2={WIDTH - PAD_RIGHT}
                    y1={y}
                    y2={y}
                    stroke="var(--color-border)"
                    strokeWidth="0.5"
                    strokeDasharray="2 3"
                  />
                  <text
                    x={PAD_LEFT - 6}
                    y={y + 6}
                    textAnchor="end"
                    fontSize={fontAxis}
                    fill="var(--color-fg-subtle)"
                  >
                    {w}W
                  </text>
                </g>
              );
            })}

            {/* X axis */}
            <line
              x1={PAD_LEFT}
              x2={WIDTH - PAD_RIGHT}
              y1={HEIGHT - PAD_BOTTOM}
              y2={HEIGHT - PAD_BOTTOM}
              stroke="var(--color-border)"
              strokeWidth="1"
            />
            {TICK_LABELS.map((t) => {
              if (t.s < minDuration || t.s > maxDuration) return null;
              const x = xOf(t.s);
              return (
                <g key={`x-${t.s}`}>
                  <line
                    x1={x}
                    x2={x}
                    y1={HEIGHT - PAD_BOTTOM}
                    y2={HEIGHT - PAD_BOTTOM + 4}
                    stroke="var(--color-border)"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={HEIGHT - PAD_BOTTOM + 22}
                    textAnchor="middle"
                    fontSize={fontAxis}
                    fill="var(--color-fg-subtle)"
                  >
                    {t.label}
                  </text>
                </g>
              );
            })}

            {/* Línea del modelo */}
            <path
              {...ENTRA.area}
              d={modelPathD}
              fill="none"
              stroke="var(--color-brand)"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              opacity="0.7"
            />

            {/* Scatter dots */}
            {visible.map((p) => {
              const cx = xOf(p.duration_s);
              const cy = yOf(p.max_watts);
              const tooltip = `${fmtDuration(p.duration_s)} · ${p.max_watts}W${p.degraded ? " (aprox.)" : ""}`;
              return (
                <circle
                  key={`pt-${p.duration_s}`}
                  {...ENTRA.area}
                  cx={cx}
                  cy={cy}
                  r="4"
                  fill="var(--color-brand)"
                  stroke="var(--color-bg)"
                  strokeWidth="1.5"
                  opacity={p.degraded ? 0.45 : 1}
                >
                  <title>{tooltip}</title>
                </circle>
              );
            })}

            {/* Resalte del punto activo (tap/hover/teclado). */}
            {activePoint && (
              <circle
                cx={xOf(activePoint.duration_s)}
                cy={yOf(activePoint.max_watts)}
                r="8"
                fill="none"
                stroke="var(--color-brand)"
                strokeWidth="2"
                pointerEvents="none"
              />
            )}

            {/*
             * Capa de impacto — cubre TODO el área de dibujo, no cada círculo
             * (4px de diámetro real en móvil; el hueco mínimo entre puntos
             * vecinos en escala log ronda los 7.5px, así que ni agrandarlos
             * evita el solape). Resuelve al punto más cercano en X. También es
             * el control de teclado (`role="slider"`, flechas).
             */}
            <rect
              x={PAD_LEFT}
              y={PAD_TOP}
              width={innerW}
              height={innerH}
              fill="transparent"
              tabIndex={0}
              role="slider"
              aria-orientation="horizontal"
              aria-label="Explorar curva de potencia por duración"
              aria-valuemin={0}
              aria-valuemax={Math.max(0, visible.length - 1)}
              aria-valuenow={describedIndex}
              aria-valuetext={describedPoint ? describePoint(describedPoint) : undefined}
              className="cursor-pointer"
              style={{ touchAction: "manipulation" }}
              onMouseMove={(e) => setHoverIndex(nearestIndexFromClientX(e.clientX))}
              onMouseLeave={() => setHoverIndex(null)}
              onClick={(e) => setPinnedIndex(nearestIndexFromClientX(e.clientX))}
              onFocus={() => setPinnedIndex((cur) => cur ?? 0)}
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
                    setPinnedIndex(visible.length - 1);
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

          {/* Tooltip HTML — visual únicamente (aria-hidden): el anuncio a
              lector de pantalla ya lo hace `aria-valuetext` del control de
              arriba. */}
          {globoPunto && globoPos.lectura && (
            <div
              aria-hidden="true"
              data-visible={globoIndice.visible && globoPos.visible}
              onAnimationEnd={(e) => {
                globoIndice.alAcabar(e);
                globoPos.alAcabar(e);
              }}
              className={cn(
                LECTURA,
                "pointer-events-none absolute z-10 rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-xs shadow-md",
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
              <div className="font-semibold text-[color:var(--color-fg)]">
                {fmtDuration(globoPunto.duration_s)} · {globoPunto.max_watts} W
              </div>
              {globoPunto.degraded && (
                <div className="mt-0.5 max-w-[11rem] text-[0.75rem] text-[color:var(--color-fg-subtle)]">
                  Aproximado — datos de menor resolución
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-4 text-[0.75rem] text-[color:var(--color-fg-muted)]">
            <span className="flex items-center gap-1.5">
              <span
                className="inline-block size-2 rounded-full"
                style={{ backgroundColor: "var(--color-brand)" }}
                aria-hidden
              />
              MMP medida
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="inline-block h-0.5 w-4 border-t border-dashed"
                style={{ borderColor: "var(--color-brand)" }}
                aria-hidden
              />
              Modelo CP + W&apos;/t
            </span>
          </div>
        </div>

        {/* Sidebar tarjeta */}
        <aside className="flex flex-col gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
          <div>
            <div className="text-[0.75rem] uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
              Potencia crítica
            </div>
            <div className="text-2xl font-semibold text-[color:var(--color-fg)]">
              {model.cp}{" "}
              <span className="text-sm font-medium text-[color:var(--color-fg-muted)]">
                W
              </span>
            </div>
          </div>
          <div>
            <div className="text-[0.75rem] uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
              W&apos; (anaeróbico)
            </div>
            <div className="text-base font-semibold text-[color:var(--color-fg)]">
              {(model.wPrime / 1000).toFixed(1)}{" "}
              <span className="text-xs font-medium text-[color:var(--color-fg-muted)]">
                kJ
              </span>
            </div>
          </div>
          <div>
            <div className="text-[0.75rem] uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
              mFTP (CP × 0.95)
            </div>
            <div className="text-base font-semibold text-[color:var(--color-fg)]">
              {model.mFtp}{" "}
              <span className="text-xs font-medium text-[color:var(--color-fg-muted)]">
                W
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <span
              className="inline-flex items-center rounded-full px-2 py-0.5 text-[0.75rem] font-medium uppercase tracking-wide"
              style={{
                backgroundColor: QUALITY_COLOR[model.fitQuality],
                color: "white",
              }}
            >
              {QUALITY_LABEL[model.fitQuality]}
            </span>
            <span className="text-[0.75rem] text-[color:var(--color-fg-muted)]">
              R² = {model.r2.toFixed(2)}
            </span>
          </div>
          {/* Todo el texto en una sola expresión: partir el plural en dos líneas
              de JSX metía un espacio entre medias y en pantalla se leía
              «8 punto s». */}
          <p className="text-[0.75rem] text-[color:var(--color-fg-subtle)]">
            {`Calculado sobre ${model.pointsUsed} ${
              model.pointsUsed === 1 ? "punto" : "puntos"
            } (2–20 min, no degradados).`}
          </p>

          {showDrift && currentFtp != null && (
            <div className="mt-1 flex flex-col gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
              <span>
                <strong>Modelado: {model.mFtp}W</strong>{" "}
                <span className="text-amber-700/80 dark:text-amber-400/80">
                  (actual: {currentFtp}W {driftPct! > 0 ? "+" : ""}
                  {driftPct}%)
                </span>
              </span>
              <Link
                href="/zonas"
                transitionTypes={IR_AL_DETALLE}
                className="font-medium underline-offset-2 hover:underline"
              >
                Actualizar en /zonas →
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
