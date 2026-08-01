import type { PmcPoint } from "@/lib/strava/metrics";

/**
 * Tamaño del texto de ejes y leyenda, en UNIDADES DE viewBox.
 *
 * Aquí el SVG lleva `preserveAspectRatio="none"` y una altura en px igual a
 * la altura del viewBox, así que la escala vertical es exactamente 1: 9
 * unidades eran 9 px de alto. Lo que sí se deforma es el ANCHO (720 unidades
 * en ~326 px de móvil ⇒ los glifos salen al 45% de su anchura). Subir a 12
 * recupera altura; la compresión horizontal es estructural (ver informe).
 */
const FONT_AXIS = 12;

/**
 * Performance Management Chart (PMC) — gráfico inline SVG sin librería.
 *
 * Renderiza la curva CTL (fitness, 42d), ATL (fatiga, 7d) y barras diarias
 * de TSS. El eje secundario muestra TSB con un tinte verde/rojo.
 *
 * Server component — sin interactividad. Tooltip vía <title> nativo en cada
 * día.
 *
 * Forecast (A3): si se pasa `forecast`, se concatena al histórico. Las
 * líneas futuras se pintan con stroke-dasharray, hay un sombreado de fondo
 * en la zona futura y un separador vertical "hoy".
 */
export function PmcChart({
  points,
  forecast,
  variant = "full",
  className,
}: {
  points: PmcPoint[];
  /** Proyección PMC a futuro (TSS planeado de assignments). */
  forecast?: PmcPoint[];
  /** "full" muestra ejes y leyenda; "mini" solo las dos líneas. */
  variant?: "full" | "mini";
  className?: string;
}) {
  if (points.length === 0) {
    return (
      <div
        className={
          "rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-6 text-center text-sm text-[color:var(--color-fg-subtle)] " +
          (className ?? "")
        }
      >
        Sin datos de carga todavía.
      </div>
    );
  }

  const histN = points.length;
  const futN = forecast?.length ?? 0;
  const all: PmcPoint[] = futN > 0 ? [...points, ...forecast!] : points;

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
  const maxLoad = Math.max(
    100,
    ...all.map((p) => Math.max(p.tss, p.ctl, p.atl)),
  );
  const yLoadFor = (v: number) =>
    padT + innerH - (v / maxLoad) * innerH;

  // Escala Y derecha — TSB simétrica.
  const maxAbsTsb = Math.max(
    25,
    ...all.map((p) => Math.abs(p.tsb)),
  );
  const yTsbFor = (v: number) =>
    padT + innerH / 2 - (v / maxAbsTsb) * (innerH / 2);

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
  const MIN_TICK_GAP = 44;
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
    const step = maxLoad <= 100 ? 25 : maxLoad <= 200 ? 50 : 100;
    const ticks: number[] = [];
    for (let v = 0; v <= maxLoad; v += step) ticks.push(v);
    return ticks;
  })();

  // Leyenda numérica = último histórico (CTL/ATL/TSB de HOY).
  const last = points[histN - 1];

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height: variant === "mini" ? 140 : 220 }}
        role="img"
        aria-label={`Curva de carga (PMC). CTL actual ${last.ctl}, ATL ${last.atl}, TSB ${last.tsb}.`}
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
        <g opacity={0.18}>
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
              <text
                x={padL - 6}
                y={yLoadFor(v) + 4}
                fontSize={FONT_AXIS}
                textAnchor="end"
                fill="currentColor"
                opacity={0.55}
              >
                {v}
              </text>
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
            <text
              x={W - padR + 4}
              y={tsbZero + 4}
              fontSize={FONT_AXIS}
              textAnchor="start"
              fill="currentColor"
              opacity={0.55}
            >
              TSB 0
            </text>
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

        {/* Barras TSS diarias (histórico + forecast plan en opacidad menor) */}
        {all.map((p, i) => {
          if (p.tss <= 0) return null;
          const isFuture = i >= histN;
          const y = yLoadFor(p.tss);
          const h = padT + innerH - y;
          return (
            <rect
              key={`b-${p.date}-${i}`}
              x={xFor(i) - barW / 2}
              y={y}
              width={barW}
              height={Math.max(1, h)}
              fill="currentColor"
              opacity={isFuture ? 0.10 : 0.22}
            >
              <title>
                {p.date}
                {isFuture ? " (plan)" : ""} — TSS {p.tss} · CTL {p.ctl} · ATL{" "}
                {p.atl} · TSB {p.tsb}
              </title>
            </rect>
          );
        })}

        {/* CTL histórico */}
        <path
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
            {variant === "full" && (
              <text
                x={todayX + 4}
                y={padT + 10}
                fontSize={FONT_AXIS}
                fill="currentColor"
                opacity={0.6}
              >
                hoy
              </text>
            )}
          </>
        )}

        {/* Eje X */}
        {variant === "full" &&
          xTicks.map(({ i, p }) => (
            <text
              key={`xt-${p.date}`}
              x={xFor(i)}
              y={H - padB + 14}
              fontSize={FONT_AXIS}
              textAnchor="middle"
              fill="currentColor"
              opacity={0.55}
            >
              {p.date.slice(5)}
            </text>
          ))}

        {/* Leyenda */}
        {variant === "full" && (
          <g transform={`translate(${W - padR - 200}, ${padT + 4})`}>
            <rect width={200} height={20} fill="var(--color-surface)" opacity={0.7} rx={4} />
            <g
              transform="translate(8, 13)"
              fontSize={FONT_AXIS}
              fill="currentColor"
            >
              <line x1={0} x2={14} y1={-4} y2={-4} stroke="var(--color-brand)" strokeWidth={2} />
              <text x={18} y={0}>CTL</text>
              <line
                x1={50}
                x2={64}
                y1={-4}
                y2={-4}
                stroke="var(--color-danger)"
                strokeWidth={1.5}
                strokeDasharray="3 2"
              />
              <text x={68} y={0}>ATL</text>
              <rect x={102} y={-8} width={10} height={8} fill="currentColor" opacity={0.22} />
              <text x={116} y={0}>TSS</text>
              <rect
                x={144}
                y={-8}
                width={10}
                height={8}
                fill="var(--color-success)"
                opacity={0.4}
              />
              <text x={158} y={0}>TSB</text>
            </g>
          </g>
        )}
      </svg>

      {variant === "full" && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[color:var(--color-fg-subtle)] tabular-nums">
          <span>
            CTL{" "}
            <b className="text-[color:var(--color-fg)]">{last.ctl.toFixed(1)}</b>
          </span>
          <span>
            ATL <b className="text-[color:var(--color-fg)]">{last.atl.toFixed(1)}</b>
          </span>
          <span>
            TSB{" "}
            {/* Mismo par semántico que el tinte del área: fresco / fatigado.
                `text-emerald-600` y `text-red-600` eran valores fijos de la
                paleta de Tailwind, ciegos al tema y ajenos a los tokens. */}
            <b
              className={
                last.tsb >= 0
                  ? "text-[color:var(--color-success)]"
                  : "text-[color:var(--color-danger)]"
              }
            >
              {last.tsb >= 0 ? "+" : ""}
              {last.tsb.toFixed(1)}
            </b>
          </span>
        </div>
      )}
    </div>
  );
}
