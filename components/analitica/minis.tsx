/**
 * LAS MINI GRÁFICAS de la lista «Más análisis» (64 × 28): un guiño de lo que
 * hay dentro, sin ejes ni cifras (la cifra va escrita al lado). Decorativas
 * para el lector de pantalla: la fila ya dice el dato.
 */
import type { CSSProperties } from "react";

const W = 64;
const H = 28;

/** Las horas de cada semana; la actual, más oscura. */
export function MiniBarras({ valores }: { valores: readonly number[] }) {
  const max = Math.max(...valores, 1);
  const paso = W / valores.length;
  const ancho = Math.max(2, paso - 2);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
      {valores.map((v, i) => {
        const h = v > 0 ? Math.max(2, (v / max) * H) : 1;
        return (
          <rect
            key={i}
            x={i * paso + (paso - ancho) / 2}
            y={H - h}
            width={ancho}
            height={h}
            rx={1}
            fill={i === valores.length - 1 ? "var(--color-fg)" : "var(--pmc-contexto)"}
            data-trazo={v > 0 ? "barra" : undefined}
          />
        );
      })}
    </svg>
  );
}

/** El reparto por zonas, una barra por zona con su color. */
export function MiniZonas({ zonas }: { zonas: readonly { z: number; pct: number }[] }) {
  const max = Math.max(...zonas.map((z) => z.pct), 1);
  const paso = W / zonas.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
      {zonas.map((z, i) => {
        const h = Math.max(2, (z.pct / max) * H);
        return <rect key={z.z} x={i * paso + 1} y={H - h} width={paso - 3} height={h} rx={1.5} fill={`var(--zone-z${z.z})`} data-trazo={z.pct > 0 ? "barra" : undefined} />;
      })}
    </svg>
  );
}

/** Una curva (potencia o ritmo) sobre el eje del tiempo en logaritmo. */
export function MiniCurva({
  puntos,
  color,
  invertir = false,
}: {
  puntos: readonly { x: number; y: number }[];
  color: string;
  /** El ritmo: menos es mejor, así que lo rápido va arriba. */
  invertir?: boolean;
}) {
  if (puntos.length < 2) return null;
  const xs = puntos.map((p) => Math.log(p.x));
  const ys = puntos.map((p) => p.y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const d = puntos
    .map((p, i) => {
      const x = ((xs[i] - x0) / (x1 - x0 || 1)) * W;
      const t = (p.y - y0) / (y1 - y0 || 1);
      const y = 2 + (invertir ? t : 1 - t) * (H - 4);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ "--c": color } as CSSProperties}>
      <path d={d} fill="none" stroke="var(--c)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" data-trazo="linea" />
    </svg>
  );
}
