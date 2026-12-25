/**
 * DE LAS CURVAS GUARDADAS A LO QUE SE PINTA (Analítica nueva, 23-dic-2026).
 * PURO, con su test al lado: los puntos de la curva de potencia y de la de
 * ritmo, la escala de la gráfica (el eje del tiempo o de la distancia en
 * logaritmo, que es como se lee una curva de esfuerzos) y el reparto por zonas.
 */
import type { CurvaDePotencia } from "@/lib/actividades/curva-de-potencia";
import type { CurvaDeRitmo } from "@/lib/carga/picos-de-carrera";

export interface PuntoDeCurva {
  /** Segundos (potencia) o metros (ritmo). */
  x: number;
  /** Vatios, o segundos por km. */
  y: number;
}

/** La curva de potencia: duración → vatios, solo donde hay marca. */
export function curvaDePotencia(c: CurvaDePotencia): PuntoDeCurva[] {
  return c.puntos
    .filter((p) => p.max_watts > 0 && p.duration_s > 0)
    .map((p) => ({ x: p.duration_s, y: p.max_watts }))
    .sort((a, b) => a.x - b.x);
}

/** La curva de ritmo: distancia → segundos por km, solo donde hay marca. */
export function curvaDeRitmo(c: CurvaDeRitmo): PuntoDeCurva[] {
  return c.puntos
    .filter((p) => p.segundos != null && p.segundos > 0 && p.distancia_m > 0)
    .map((p) => ({ x: p.distancia_m, y: (p.segundos as number) / (p.distancia_m / 1000) }))
    .sort((a, b) => a.x - b.x);
}

/** El % del tiempo en Z1 y Z2 («en suave»), redondeado. */
export function pctSuave(zonas: readonly { z: number; pct: number }[]): number {
  return Math.round(zonas.filter((z) => z.z <= 2).reduce((t, z) => t + z.pct, 0));
}

/** El nombre de cada zona de pulso, en llano. */
export function nombreDeZona(z: number): string {
  return ["Recuperación", "Suave", "Ritmo", "Umbral", "Máximo", "Anaeróbico", "Esprint"][z - 1] ?? `Zona ${z}`;
}

export interface CurvaDibujada {
  ancho: number;
  alto: number;
  /** La línea principal. */
  linea: string;
  /** La de contexto (rayas), o `null`. */
  contexto: string | null;
  /** Los puntos de la principal, en px del lienzo, en su orden. */
  puntos: { x: number; px: number; py: number }[];
  /** La altura (px) de la de contexto en cada x que tiene, por su x. */
  contextoEn: Record<number, number>;
  /** Líneas guía horizontales, con su valor. */
  guias: { py: number; valor: number }[];
  /** Dónde cae cada marca del eje X que entra en el rango. */
  marcas: { px: number; x: number }[];
}

const PASOS = [5, 10, 15, 30, 50, 60, 100, 120, 200, 250, 300, 500, 600, 1000];

/**
 * La escala y los trazos de una curva. `invertir` (el ritmo): menos es mejor,
 * así que lo rápido va arriba y el eje no parte de cero. La potencia sí parte
 * de cero. `null` con menos de dos puntos: no hay línea que dibujar.
 */
export function dibujarCurva(
  principal: readonly PuntoDeCurva[],
  contexto: readonly PuntoDeCurva[] | null,
  { ancho = 320, alto = 160, invertir = false, marcas = [] as readonly number[] } = {},
): CurvaDibujada | null {
  if (principal.length < 2) return null;
  const todos = contexto ? [...principal, ...contexto] : [...principal];
  const lx = todos.map((p) => Math.log(p.x));
  const [x0, x1] = [Math.min(...lx), Math.max(...lx)];
  const ys = todos.map((p) => p.y);
  let lo = invertir ? Math.min(...ys) : 0;
  let hi = Math.max(...ys);
  const paso = PASOS.find((s) => (hi - lo) / s <= 3.2) ?? PASOS[PASOS.length - 1];
  lo = invertir ? Math.floor(lo / paso) * paso : 0;
  hi = Math.ceil(hi / paso) * paso;
  if (hi === lo) hi = lo + paso;

  const margen = 6;
  const px = (x: number) => ((Math.log(x) - x0) / (x1 - x0 || 1)) * ancho;
  const py = (y: number) => {
    const t = (y - lo) / (hi - lo);
    return margen + (invertir ? t : 1 - t) * (alto - 2 * margen);
  };
  const r = (n: number) => Math.round(n * 10) / 10;
  const trazo = (ps: readonly PuntoDeCurva[]) => ps.map((p, i) => `${i === 0 ? "M" : "L"}${r(px(p.x))} ${r(py(p.y))}`).join(" ");

  const guias: CurvaDibujada["guias"] = [];
  for (let v = lo; v <= hi + 1e-9; v += paso) {
    if (!invertir && v === 0) continue;
    guias.push({ py: r(py(v)), valor: v });
  }
  const [minX, maxX] = [Math.exp(x0), Math.exp(x1)];
  return {
    ancho,
    alto,
    linea: trazo(principal),
    contexto: contexto && contexto.length >= 2 ? trazo(contexto) : null,
    puntos: principal.map((p) => ({ x: p.x, px: r(px(p.x)), py: r(py(p.y)) })),
    contextoEn: Object.fromEntries((contexto ?? []).map((p) => [p.x, r(py(p.y))])),
    guias,
    marcas: marcas.filter((m) => m >= minX * 0.999 && m <= maxX * 1.001).map((m) => ({ x: m, px: r(px(m)) })),
  };
}
