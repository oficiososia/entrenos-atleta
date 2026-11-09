"use client";

import { Activity } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";
import { LECTURA, useLecturaQueSeVa } from "@/components/ui/chart-readout";
import { useEntraEnPantalla } from "@/components/ui/entra-en-pantalla";
import { letraEnUnidades, useAnchoReal } from "@/components/ui/use-letra-de-grafica";
import { formatDuration } from "@/lib/actividades/format";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import {
  zoneCssVar,
  zoneRatioBand,
  type OverlaySpan,
} from "@/lib/actividades/overlay";

import styles from "./actividades.module.css";

export interface CompactStreams {
  bucket_s: number;
  sampled_at_s: number[];
  heartrate?: number[];
  watts?: number[];
  velocity_smooth?: number[];
  altitude?: number[];
  cadence?: number[];
  grade_smooth?: number[];
}

interface SeriesSpec {
  key: keyof Omit<CompactStreams, "bucket_s" | "sampled_at_s">;
  label: string;
  color: string;
  unit: string;
  /** Si la serie es plana en cero hasta cierto punto, no tiene sentido. */
  treatZeroAsMissing?: boolean;
}

/**
 * Cada serie toma su color de la familia `--metric-*`: el color aquí no dice
 * «qué intensidad» (eso son las zonas) ni «qué deporte» (eso son las
 * disciplinas), dice QUÉ SE MIDE. Los tokens tienen par claro/oscuro, así que
 * las series dejan de apagarse contra el fondo casi negro.
 *
 * La potencia era `#8B5CF6` (violeta) y ahora la MARCA es violeta: una serie
 * de datos se leía como «esto es pulsable». `--metric-power` es fucsia: sigue
 * en la familia púrpura que el atleta espera de otras apps, sin colisionar
 * con el acento interactivo.
 */
const SERIES: SeriesSpec[] = [
  {
    key: "heartrate",
    label: "Frecuencia cardiaca",
    color: "var(--metric-hr)",
    unit: "bpm",
  },
  { key: "watts", label: "Potencia", color: "var(--metric-power)", unit: "W" },
  {
    key: "velocity_smooth",
    label: "Velocidad",
    color: "var(--metric-speed)",
    unit: "m/s",
  },
  {
    key: "altitude",
    label: "Altitud",
    color: "var(--metric-altitude)",
    unit: "m",
  },
  {
    key: "cadence",
    label: "Cadencia",
    color: "var(--metric-cadence)",
    unit: "rpm",
  },
];

/** Series adicionales solo para tooltip (sin panel). */
const TOOLTIP_EXTRA: SeriesSpec[] = [
  {
    key: "grade_smooth",
    label: "Pendiente",
    color: "var(--metric-grade)",
    unit: "%",
  },
];

/**
 * Tipografía del SVG. OJO: son UNIDADES DE viewBox, no píxeles.
 *
 * El SVG se dibuja con `preserveAspectRatio` por defecto (`xMidYMid meet`)
 * dentro de una caja de `min-w-[420px]` sobre un viewBox de 720 de ancho, así
 * que en móvil la escala real es 420/720 = 0.583 (medido con
 * `getScreenCTM()`). A 13 unidades el texto de eje renderiza a 7.58 px reales
 * — por debajo de cualquier mínimo legible, pero es un límite del ANCHO
 * disponible en el teléfono (720 unidades de viewBox contra ~420 px de caja),
 * no de la altura: por eso el fix de letterboxing de más abajo (`aspectRatio`
 * en vez de `height` fija) no cambia este número, solo elimina el hueco en
 * blanco arriba/abajo.
 *
 * El nombre de cada serie y su unidad YA NO viven en el canalón izquierdo:
 * antes competían con el valor máx/mín por los mismos `PADDING_L` = 56
 * unidades — medido, «Frecuencia cardiaca» a tamaño 13 ocupa 124,9 unidades y
 * su borde derecho caía en x≈133, muy dentro del área de datos (que empieza
 * en x=56). Subir el tamaño de letra empeoraba ese solape porque la etiqueta
 * es lo ancho, no lo alto. Ahora viven en la leyenda (dot + nombre + unidad)
 * encima del gráfico, una vez para todos los paneles; el canalón solo aloja
 * el valor máx/mín (números tabulares, ancho fijo por dígito), así que
 * `PADDING_L` puede bajar a lo que esos números necesitan.
 */
/* El tamaño en unidades ya no es una constante: `useLetraDeGrafica` lo despeja
 * del ancho real para que salga a 12 px (QA 9-nov, X-02). Entre 13 (a 720 px o
 * más, su ancho nativo) y 22 (a 420 px, el `min-w` del móvil: 22 × 420/720 ≈
 * 12,8 px). */
const LETRA_MIN = 13;
const LETRA_MAX = 22;

function safeRound(n: number): string {
  // Evita "-0" cuando el valor está muy cerca de cero.
  const v = Math.round(n);
  return Object.is(v, -0) ? "0" : String(v);
}

function formatSeriesValue(key: SeriesSpec["key"], value: number): string {
  switch (key) {
    case "heartrate":
      return `${safeRound(value)} bpm`;
    case "watts":
      return `${safeRound(value)} W`;
    case "velocity_smooth":
      return `${value.toFixed(1)} m/s`;
    case "altitude":
      return `${safeRound(value)} m`;
    case "cadence":
      return `${safeRound(value)} rpm`;
    case "grade_smooth":
      return `${value.toFixed(1)} %`;
    default:
      return String(value);
  }
}

interface PanelData {
  spec: SeriesSpec;
  path: string;
  area: string;
  min: number;
  max: number;
  /** Valores por índice del array original (NaN si faltan), para mapear el crosshair. */
  values: (number | null)[];
}

function buildPanel(
  spec: SeriesSpec,
  values: number[],
  times: number[],
  width: number,
  height: number,
  paddingL: number,
  paddingR: number,
  paddingT: number,
  paddingB: number,
): PanelData | null {
  const valid: { t: number; v: number }[] = [];
  const byIndex: (number | null)[] = new Array(values.length).fill(null);
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v === "number" && !Number.isNaN(v)) {
      valid.push({ t: times[i], v });
      byIndex[i] = v;
    }
  }
  if (valid.length < 2) return null;

  let min = Infinity;
  let max = -Infinity;
  for (const p of valid) {
    if (p.v < min) min = p.v;
    if (p.v > max) max = p.v;
  }
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const tMin = times[0];
  const tMax = times[times.length - 1];
  const innerW = width - paddingL - paddingR;
  const innerH = height - paddingT - paddingB;
  const xOf = (t: number) =>
    paddingL + ((t - tMin) / Math.max(tMax - tMin, 1)) * innerW;
  const yOf = (v: number) =>
    paddingT + innerH - ((v - min) / (max - min)) * innerH;

  const path = valid
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"}${xOf(p.t).toFixed(1)},${yOf(p.v).toFixed(1)}`,
    )
    .join(" ");
  // Área debajo de la curva (relleno suave)
  const first = valid[0];
  const last = valid[valid.length - 1];
  const area =
    `M${xOf(first.t).toFixed(1)},${(paddingT + innerH).toFixed(1)} ` +
    valid
      .map(
        (p) =>
          `L${xOf(p.t).toFixed(1)},${yOf(p.v).toFixed(1)}`,
      )
      .join(" ") +
    ` L${xOf(last.t).toFixed(1)},${(paddingT + innerH).toFixed(1)} Z`;

  return { spec, path, area, min, max, values: byIndex };
}

/** Métrica primaria por disciplina (sobre la que se pinta el overlay del plan). */
function primaryMetricFor(discipline: DisciplineCode | null | undefined):
  | "heartrate"
  | "watts"
  | "velocity_smooth"
  | null {
  if (discipline === "ciclismo") return "watts";
  if (discipline === "carrera" || discipline === "natacion") return "heartrate";
  return null;
}

export interface StreamMarker {
  /** Tiempo absoluto en s desde el inicio (mismo eje que `sampled_at_s`). */
  at_s: number;
  /** Etiqueta opcional para futuros tooltips; ahora no se renderiza. */
  label?: string;
}

export function StreamsChart({
  streams,
  overlay,
  discipline,
  markers,
  pie,
}: {
  streams: CompactStreams;
  /** Overlay del entreno planificado (TrainingPeaks-style). */
  overlay?: OverlaySpan[];
  /** Disciplina interna; determina qué panel recibe el overlay. */
  discipline?: DisciplineCode | null;
  /**
   * Líneas verticales sutiles (e.g. inicios de intervalos auto-detectados).
   * Solo visual — no interceptan eventos.
   */
  markers?: StreamMarker[];
  /**
   * Lo que va al pie, dentro de la misma tarjeta: la cinta de cumplimiento
   * (`compliance-ribbon.tsx`), que describe el mismo eje de tiempo.
   */
  pie?: ReactNode;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const anchoReal = useAnchoReal(svgRef);
  const fontAxis = letraEnUnidades({ px: 12, anchoViewBox: 720, anchoReal, min: LETRA_MIN, max: LETRA_MAX });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ left: number; top: number } | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  // Tooltip "fijado" por un tap en táctil: sobrevive a que el dedo se levante
  // (ver handleTouchStart/onTouchEnd más abajo). En ratón nunca se activa —
  // el hover de escritorio ya se sostiene solo mientras el puntero está encima.
  const [pinned, setPinned] = useState(false);
  // Un tap sobre el punto YA fijado debe soltarlo; este ref evita que un
  // touchmove minúsculo (temblor del dedo) dentro del MISMO gesto lo reviva.
  const touchDismissRef = useRef(false);

  // Tap fuera del gráfico con el tooltip fijado → soltarlo. Solo se suscribe
  // mientras `pinned` es true, así que no añade coste cuando no aplica.
  useEffect(() => {
    if (!pinned) return;
    function onPointerDownOutside(ev: PointerEvent) {
      const container = containerRef.current;
      if (container && ev.target instanceof Node && container.contains(ev.target)) {
        return;
      }
      setHoverIndex(null);
      setTooltipPos(null);
      setPinned(false);
    }
    document.addEventListener("pointerdown", onPointerDownOutside);
    return () => document.removeEventListener("pointerdown", onPointerDownOutside);
  }, [pinned]);

  const PANEL_H = 70;
  // Ya no aloja nombre+unidad de la serie (ver comentario de FONT_AXIS): solo
  // el valor máx/mín, números tabulares de hasta 4 cifras (+ signo). Medido:
  // "3500"/"1500" ocupan 32,45 unidades a tamaño 13 negrita; con
  // PADDING_L=44 el hueco disponible (PADDING_L-4=40) deja margen de sobra,
  // incluso para el caso límite de 5 caracteres ("-1234" = 37,88).
  // 60 (antes 44): «3500» en negrita a 22 unidades ocupa ≈55.
  const PADDING_L = 60;
  const PADDING_R = 16;
  const PADDING_T = 8;
  const PADDING_B = 4;
  // Sube de 18 a 22 para dejar sitio a la etiqueta de tiempo, que pasa de 9 a
  // 13 unidades de viewBox (descendentes incluidas).
  // 30 (antes 22): la etiqueta de tiempo llega a 22 unidades.
  const TIME_AXIS_H = 30;
  const width = 720;

  const layout = useMemo(() => {
    if (!streams || !streams.sampled_at_s?.length) return null;
    const tMin = streams.sampled_at_s[0];
    const tMax = streams.sampled_at_s[streams.sampled_at_s.length - 1];
    const panels: PanelData[] = [];
    for (const spec of SERIES) {
      const data = streams[spec.key] as number[] | undefined;
      if (!data || data.length === 0) continue;
      const built = buildPanel(
        spec,
        data,
        streams.sampled_at_s,
        width,
        PANEL_H,
        PADDING_L,
        PADDING_R,
        PADDING_T,
        PADDING_B,
      );
      if (built) panels.push(built);
    }
    if (panels.length === 0) return null;
    const totalHeight =
      panels.length * PANEL_H + TIME_AXIS_H + panels.length * 4;
    return { tMin, tMax, panels, totalHeight };
  }, [streams]);

  // Fase 4B: la primera vez que se ve, cada serie se dibuja y su área
  // aparece; el globo aparece y se va con un fundido, quedándose donde estaba.
  const claseDeEntrada = useEntraEnPantalla(containerRef, { pintada: layout != null });
  const globoIndice = useLecturaQueSeVa(hoverIndex);
  const globoPos = useLecturaQueSeVa(tooltipPos);

  if (!layout) return null;
  const { tMin, tMax, panels, totalHeight } = layout;

  // ¿Qué panel recibe el overlay del plan? El de la métrica primaria de la
  // disciplina (HR para correr/nadar, watts para bici). Si no existe el panel
  // (e.g. corredor sin pulsómetro), no se pinta nada.
  const primaryMetric = primaryMetricFor(discipline);
  const overlayPanelIndex = primaryMetric
    ? panels.findIndex((p) => p.spec.key === primaryMetric)
    : -1;
  const overlayPanel =
    overlayPanelIndex >= 0 ? panels[overlayPanelIndex] : null;

  // Eje X
  const ticks = 4;
  const tStep = (tMax - tMin) / ticks;
  const xAt = (t: number) =>
    PADDING_L + ((t - tMin) / Math.max(tMax - tMin, 1)) * (width - PADDING_L - PADDING_R);

  // Convierte coord X de cliente (px) a índice del bucket más cercano.
  function indexFromClientX(clientX: number): number | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return null;
    const ratio = width / rect.width; // viewBox.width / svg.clientWidth
    const xInViewBox = (clientX - rect.left) * ratio;
    // Clamp al área de dibujo
    const usableLeft = PADDING_L;
    const usableRight = width - PADDING_R;
    const clampedX = Math.min(Math.max(xInViewBox, usableLeft), usableRight);
    const span = tMax - tMin;
    if (span <= 0) return 0;
    const t = tMin + ((clampedX - usableLeft) / (usableRight - usableLeft)) * span;
    // Búsqueda binaria del bucket más cercano en sampled_at_s
    const arr = streams.sampled_at_s;
    let lo = 0;
    let hi = arr.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid] < t) lo = mid + 1;
      else hi = mid;
    }
    // Comparar con vecino para devolver el más cercano
    if (lo > 0 && Math.abs(arr[lo - 1] - t) < Math.abs(arr[lo] - t)) {
      return lo - 1;
    }
    return lo;
  }

  function handleMove(clientX: number) {
    // Cualquier movimiento en vivo (ratón u dedo arrastrando) manda sobre un
    // fijado anterior: deja de estar "fijo" mientras hay contacto activo.
    setPinned(false);
    const idx = indexFromClientX(clientX);
    setHoverIndex(idx);

    // La posición del tooltip depende de getBoundingClientRect(): se calcula
    // aquí (event handler, acceso a refs válido) y se guarda en estado, en
    // lugar de leer las refs durante el render.
    const container = containerRef.current;
    const svg = svgRef.current;
    if (idx === null || !container || !svg) {
      setTooltipPos(null);
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    const relX = clientX - containerRect.left;
    const containerWidth = containerRect.width;
    // Si está cerca del borde derecho, mostrar a la izquierda del cursor
    const TOOLTIP_W_ESTIMATE = 180;
    const OFFSET = 12;
    const showLeft = relX + OFFSET + TOOLTIP_W_ESTIMATE > containerWidth;
    const left = showLeft ? Math.max(0, relX - OFFSET - TOOLTIP_W_ESTIMATE) : relX + OFFSET;
    const topRel = svgRect.top - containerRect.top + 4;
    setTooltipPos({ left, top: topRel });
  }

  function handleLeave() {
    setHoverIndex(null);
    setTooltipPos(null);
    setPinned(false);
  }

  // Tap táctil: si ya había un tooltip FIJADO y este tap cae sobre el mismo
  // punto, se suelta (toggle off). En cualquier otro caso (primer tap, o tap
  // sobre un punto distinto mientras hay uno fijado) arranca/mueve el
  // seguimiento en vivo, igual que un touchmove — ver onTouchEnd, que es
  // quien FIJA el resultado al levantar el dedo.
  function handleTouchStart(clientX: number) {
    touchDismissRef.current = false;
    const idx = indexFromClientX(clientX);
    if (pinned && idx !== null && idx === hoverIndex) {
      touchDismissRef.current = true;
      handleLeave();
      return;
    }
    handleMove(clientX);
  }

  // Datos para el tooltip: los del punto del globo que se pinta (el activo o,
  // mientras se va, el último).
  const globoIndex = globoIndice.lectura;
  const hoverEntries: { spec: SeriesSpec; value: number }[] = [];
  if (globoIndex !== null) {
    for (const p of panels) {
      const v = p.values[globoIndex];
      if (v !== null && typeof v === "number" && !Number.isNaN(v)) {
        hoverEntries.push({ spec: p.spec, value: v });
      }
    }
    // Series solo-tooltip (e.g. grade)
    for (const spec of TOOLTIP_EXTRA) {
      const data = streams[spec.key] as number[] | undefined;
      if (!data) continue;
      const v = data[globoIndex];
      if (typeof v === "number" && !Number.isNaN(v)) {
        hoverEntries.push({ spec, value: v });
      }
    }
  }

  // Coordenada X (en viewBox) del crosshair
  const hoverT = hoverIndex !== null ? streams.sampled_at_s[hoverIndex] : null;
  const hoverX = hoverT !== null ? xAt(hoverT) : null;

  // Posición del tooltip en px relativos al contenedor: calculada en el
  // handler de movimiento (ver handleMove) y guardada en estado.
  const tooltipStyle: React.CSSProperties | null = globoPos.lectura
    ? {
        position: "absolute",
        left: globoPos.lectura.left,
        top: globoPos.lectura.top,
        pointerEvents: "none",
        zIndex: 10,
      }
    : null;

  return (
    // Amanecer: una tarjeta de vidrio (la pieza común `.vidrio`).
    <section className="vidrio p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[length:var(--fs-2)] font-extrabold tracking-[0.08em] text-[color:var(--color-fg-muted)] uppercase">
          <Activity className="size-4" aria-hidden />
          Evolución de la actividad
        </h3>
        {overlay && overlay.length > 0 && primaryMetric && (
          <button
            type="button"
            onClick={() => setShowOverlay((v) => !v)}
            className="vidrio-pastilla -my-2 inline-flex min-h-11 items-center gap-1.5 px-3.5 text-[length:var(--fs-3)] font-semibold text-[color:var(--color-fg-muted)] pulsable"
            aria-pressed={showOverlay}
            title="Mostrar / ocultar el entreno planificado"
          >
            <span
              aria-hidden
              className="size-2 rounded-sm"
              style={{
                backgroundColor: showOverlay
                  ? "var(--color-brand)"
                  : "var(--color-fg-subtle)",
              }}
            />
            Plan
          </button>
        )}
      </div>

      {/* Leyenda: nombre + unidad de cada serie, UNA vez para todos los
          paneles. Antes esto vivía duplicado dentro del canalón izquierdo de
          cada panel SVG y desbordaba (ver FONT_AXIS); aquí es HTML normal,
          así que envuelve en vez de invadir el área de datos. */}
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        {panels.map((p) => (
          <span
            key={p.spec.key}
            className="inline-flex items-center gap-1.5 text-xs text-[color:var(--color-fg-muted)]"
          >
            <span
              aria-hidden
              className="inline-block size-2 shrink-0 rounded-full"
              style={{ backgroundColor: p.spec.color }}
            />
            <span className="font-medium text-[color:var(--color-fg)]">
              {p.spec.label}
            </span>
            <span>({p.spec.unit})</span>
          </span>
        ))}
      </div>

      {/* Techo de 760px. Esta gráfica es la que más crece si se la suelta:
          medido, a 1400px de ancho pasa de 224 a 451px de alto y la fuente del
          eje de 13 unidades de viewBox se ve a 25px. Con el techo puesto, a
          1440px de ventana se queda en 741px (dentro de la columna principal de
          un `<MainAside>`), que es prácticamente su ancho nativo de 720.

          Va en el div del `ref` y no en el `<svg>`: `handleMove` convierte la X
          del puntero a índice de muestra usando el rectángulo de ESTA caja, así
          que caja y dibujo tienen que medir lo mismo o el crosshair se desplaza.
          El `min-w-[420px]` y el `overflow-x-auto` siguen ahí para el teléfono:
          por debajo de 420px la gráfica no encoge, scrollea. */}
      <div
        ref={containerRef}
        className={cn("relative w-full overflow-x-auto", styles.grafica, claseDeEntrada)}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${totalHeight}`}
          className="block w-full min-w-[420px]"
          // `aspectRatio` (en vez de una altura fija en px) es lo que hace
          // que el SVG "use la caja que tiene": con altura fija, en móvil el
          // ancho se escalaba a 0,583 (min-w-420 / 720) pero el alto se
          // quedaba a escala 1, así que `meet` centraba el dibujo dejando
          // ~82px en blanco arriba y abajo (medido). Con aspect-ratio el alto
          // SIGUE al ancho en la misma proporción que el viewBox, así que las
          // dos escalas coinciden (medido: scaleX=scaleY=0,5833 vía
          // `getScreenCTM()`, cssHeight = ancho×(alto/720) exacto) y no queda
          // hueco que rellenar. `preserveAspectRatio` se deja en su valor por
          // defecto (`meet`): con las dos escalas iguales, "meet" / "slice" /
          // "none" dan el mismo resultado, así que no hace falta tocarlo (y
          // "none" seguiría deformando si algún día dejan de coincidir).
          style={{ aspectRatio: `${width} / ${totalHeight}`, touchAction: "pan-y" }}
          role="img"
          aria-label="Evolución de la actividad por métrica"
          onMouseMove={(e) => handleMove(e.clientX)}
          onMouseLeave={handleLeave}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            if (touch) handleTouchStart(touch.clientX);
          }}
          onTouchMove={(e) => {
            // Gesto ya resuelto como "soltar" en touchstart: un temblor del
            // dedo no debe revivir el tooltip dentro del mismo gesto.
            if (touchDismissRef.current) return;
            const touch = e.touches[0];
            if (touch) handleMove(touch.clientX);
          }}
          onTouchEnd={() => {
            if (touchDismissRef.current) {
              touchDismissRef.current = false;
              return;
            }
            // Al levantar el dedo, FIJA el tooltip en vez de ocultarlo (era
            // el bug: para leer un valor había que tapar el dato con el
            // propio dedo). Tap fuera o sobre el mismo punto lo suelta —
            // ver handleTouchStart y el listener de "tap fuera" más arriba.
            if (hoverIndex !== null) setPinned(true);
          }}
          onTouchCancel={() => {
            touchDismissRef.current = false;
            handleLeave();
          }}
        >
          {panels.map((p, i) => {
            const offsetY = i * (PANEL_H + 4);
            const isOverlayPanel =
              showOverlay && overlay && overlay.length > 0 && overlayPanel === p;
            const innerH = PANEL_H - PADDING_T - PADDING_B;
            return (
              <g key={p.spec.key} transform={`translate(0, ${offsetY})`}>
                {/* Fondo del panel */}
                <rect
                  x={PADDING_L}
                  y={PADDING_T}
                  width={width - PADDING_L - PADDING_R}
                  height={PANEL_H - PADDING_T - PADDING_B}
                  fill={p.spec.color}
                  fillOpacity={0.04}
                  // Marco del panel = estructura de fondo, no eje. En oscuro
                  // el #E5E7EB anterior era una rejilla casi blanca sobre
                  // fondo casi negro: chillaba más que los propios datos.
                  stroke="var(--color-border-subtle)"
                  strokeWidth={0.5}
                />

                {/* Overlay del plan (DETRÁS de la curva real) */}
                {isOverlayPanel && (
                  <g pointerEvents="none">
                    {overlay!.map((span, si) => {
                      const x1 = xAt(tMin + span.startS);
                      const x2 = xAt(tMin + span.endS);
                      const w = Math.max(x2 - x1, 0);
                      if (w <= 0) return null;

                      // Banda Y: si hay targetMin/Max numérico, mapeamos contra
                      // la escala del panel. Si no, usamos zoneRatioBand como
                      // fallback visual. Si no hay zona, banda completa al 8%.
                      const isRest = span.kind === "rest";
                      let yTop = PADDING_T;
                      let yBot = PADDING_T + innerH;
                      let opacity = 0.18;
                      let dashedBounds = false;
                      const color = isRest ? "var(--color-fg-subtle)" : zoneCssVar(span.zone);

                      if (
                        span.targetMin != null &&
                        span.targetMax != null &&
                        p.max > p.min
                      ) {
                        const yOf = (v: number) =>
                          PADDING_T +
                          innerH -
                          ((v - p.min) / (p.max - p.min)) * innerH;
                        const hi = Math.min(span.targetMax, p.max);
                        const lo = Math.max(span.targetMin, p.min);
                        yTop = Math.min(yOf(hi), yOf(lo));
                        yBot = Math.max(yOf(hi), yOf(lo));
                        dashedBounds = true;
                      } else if (!isRest && span.zone) {
                        const band = zoneRatioBand(span.zone);
                        if (band) {
                          // band.lo / band.hi son ratios 0..1 sobre el rango
                          // visible; los proyectamos al panel.
                          yTop = PADDING_T + innerH * (1 - band.hi);
                          yBot = PADDING_T + innerH * (1 - band.lo);
                          opacity = 0.16;
                        } else {
                          opacity = 0.08;
                        }
                      } else if (isRest) {
                        opacity = 0.08;
                      } else {
                        opacity = 0.08;
                      }

                      const h = Math.max(yBot - yTop, 1);
                      return (
                        <g key={si}>
                          <rect
                            x={x1}
                            y={yTop}
                            width={w}
                            height={h}
                            fill={color}
                            fillOpacity={opacity}
                          />
                          {dashedBounds && (
                            <>
                              <line
                                x1={x1}
                                x2={x2}
                                y1={yTop}
                                y2={yTop}
                                stroke={color}
                                strokeOpacity={0.6}
                                strokeWidth={0.75}
                                strokeDasharray="3 3"
                              />
                              <line
                                x1={x1}
                                x2={x2}
                                y1={yBot}
                                y2={yBot}
                                stroke={color}
                                strokeOpacity={0.6}
                                strokeWidth={0.75}
                                strokeDasharray="3 3"
                              />
                            </>
                          )}
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* Línea media */}
                <line
                  x1={PADDING_L}
                  x2={width - PADDING_R}
                  y1={PADDING_T + (PANEL_H - PADDING_T - PADDING_B) / 2}
                  y2={PADDING_T + (PANEL_H - PADDING_T - PADDING_B) / 2}
                  stroke="var(--color-border-subtle)"
                  strokeDasharray="2 3"
                  strokeWidth={0.5}
                />

                {/* Valor máx y mín. El nombre+unidad de la serie vive en la
                    leyenda de arriba, no aquí — ver comentario de PADDING_L. */}
                <text
                  x={PADDING_L - 4}
                  y={PADDING_T + fontAxis * 0.75}
                  textAnchor="end"
                  fontSize={fontAxis}
                  fill={p.spec.color}
                  fontWeight="600"
                >
                  {safeRound(p.max)}
                </text>
                <text
                  x={PADDING_L - 4}
                  y={PANEL_H - PADDING_B - 2}
                  textAnchor="end"
                  fontSize={fontAxis}
                  fill="var(--color-fg-subtle)"
                >
                  {safeRound(p.min)}
                </text>

                {/* Área suave */}
                <path {...ENTRA.area} d={p.area} fill={p.spec.color} fillOpacity={0.12} />
                {/* Línea */}
                <path
                  {...ENTRA.linea}
                  d={p.path}
                  fill="none"
                  stroke={p.spec.color}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

          {/* Eje X de tiempo bajo el último panel */}
          <g transform={`translate(0, ${panels.length * (PANEL_H + 4)})`}>
            <line
              x1={PADDING_L}
              x2={width - PADDING_R}
              y1={0}
              y2={0}
              // Este SÍ es un eje principal (la línea de tiempo), no rejilla
              // de fondo: va a --color-border, un punto por encima.
              stroke="var(--color-border)"
              strokeWidth={1}
            />
            {Array.from({ length: ticks + 1 }, (_, i) => {
              const t = tMin + i * tStep;
              return (
                <g key={i}>
                  <line
                    x1={xAt(t)}
                    x2={xAt(t)}
                    y1={0}
                    y2={4}
                    stroke="var(--color-border)"
                    strokeWidth={1}
                  />
                  <text
                    x={xAt(t)}
                    y={fontAxis + 4}
                    textAnchor="middle"
                    fontSize={fontAxis}
                    fill="var(--color-fg-subtle)"
                  >
                    {formatDuration(t)}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Markers verticales (e.g. intervalos auto-detectados).
              Detrás del crosshair pero por encima de las series. */}
          {markers && markers.length > 0 && (
            <g pointerEvents="none" aria-hidden>
              {markers.map((m, i) => {
                if (m.at_s < tMin || m.at_s > tMax) return null;
                const x = xAt(m.at_s);
                return (
                  <line
                    key={`marker-${i}-${m.at_s}`}
                    x1={x}
                    x2={x}
                    y1={0}
                    y2={panels.length * (PANEL_H + 4)}
                    stroke="var(--color-brand)"
                    strokeOpacity={0.4}
                    strokeWidth={1}
                    strokeDasharray="2 4"
                  />
                );
              })}
            </g>
          )}

          {/* Crosshair: línea vertical + puntos sobre cada panel */}
          {hoverX !== null && hoverIndex !== null && (
            <g pointerEvents="none">
              <line
                x1={hoverX}
                x2={hoverX}
                y1={0}
                y2={panels.length * (PANEL_H + 4)}
                className="stroke-black/40 dark:stroke-white/40"
                strokeWidth={1}
              />
              {panels.map((p, i) => {
                const v = p.values[hoverIndex];
                if (v === null || typeof v !== "number" || Number.isNaN(v)) return null;
                const innerH = PANEL_H - PADDING_T - PADDING_B;
                const offsetY = i * (PANEL_H + 4);
                const y =
                  offsetY +
                  PADDING_T +
                  innerH -
                  ((v - p.min) / (p.max - p.min)) * innerH;
                return (
                  <circle
                    key={p.spec.key}
                    cx={hoverX}
                    cy={y}
                    r={4}
                    // El punto es un «hueco» sobre la tarjeta, no un disco
                    // blanco: en oscuro el #fff era el objeto más brillante
                    // de todo el gráfico.
                    fill="var(--color-surface)"
                    stroke={p.spec.color}
                    strokeWidth={2}
                  />
                );
              })}
            </g>
          )}
        </svg>

        {/* Tooltip flotante */}
        {globoIndex !== null && hoverEntries.length > 0 && tooltipStyle && (
          <div
            style={tooltipStyle}
            data-visible={globoIndice.visible && globoPos.visible}
            onAnimationEnd={(e) => {
              globoIndice.alAcabar(e);
              globoPos.alAcabar(e);
            }}
            className={cn(
              LECTURA,
              "rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-2 text-xs shadow-md",
            )}
          >
            <div className="mb-1 font-semibold text-[color:var(--color-fg)]">
              {formatDuration(streams.sampled_at_s[globoIndex])}
            </div>
            <ul className="space-y-0.5">
              {hoverEntries.map((entry) => (
                <li
                  key={entry.spec.key}
                  className="flex items-center gap-2 text-[color:var(--color-fg)]"
                >
                  <span
                    aria-hidden
                    className="inline-block size-2 rounded-full"
                    style={{ backgroundColor: entry.spec.color }}
                  />
                  <span className="text-[color:var(--color-fg-muted)]">
                    {entry.spec.label}:
                  </span>
                  <span className="font-medium">
                    {formatSeriesValue(entry.spec.key, entry.value)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {pie}
    </section>
  );
}
