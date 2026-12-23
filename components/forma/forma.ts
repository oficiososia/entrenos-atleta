/**
 * LA FORMA EN UNA GRÁFICA (componente compartido, 23-dic-2026): de la serie de
 * la PMC (CTL, ATL y TSB por día) a lo que pinta `<TuForma>`: dos líneas
 * (fondo y fatiga) en un SVG de 6 semanas, la frescura de hoy con su estado y
 * las tres filas explicadas. PURO, con su test al lado.
 *
 * Los cortes de la frescura (+5, −10 y −25) son los de lectura rápida de
 * TrainingPeaks redondeados por el club, no una ley: por encima de +5 se
 * llega fresco; entre −10 y +5, en equilibrio; por debajo, con carga.
 */

export interface PuntoDeLaPmc {
  date: string;
  ctl: number;
  atl: number;
  tsb: number;
}

/** El estado de la frescura, para el color y la frase. */
export type EstadoDeFrescura = "fresco" | "equilibrio" | "carga" | "mucha-carga";

export function estadoDeFrescura(tsb: number): EstadoDeFrescura {
  if (tsb > 5) return "fresco";
  if (tsb >= -10) return "equilibrio";
  if (tsb >= -25) return "carga";
  return "mucha-carga";
}

/**
 * «Fondo menos fatiga: hoy vas con mucha carga». Sin género. Para un día
 * pasado (el Calendario con otro día elegido), en pasado: «ibas con carga».
 */
export function fraseDeFrescura(tsb: number, opciones: { pasado?: boolean } = {}): string {
  const que: Record<EstadoDeFrescura, string> = opciones.pasado
    ? {
        fresco: "llegabas con frescura",
        equilibrio: "ibas en equilibrio",
        carga: "ibas con carga",
        "mucha-carga": "ibas con mucha carga",
      }
    : {
        fresco: "hoy llegas con frescura",
        equilibrio: "hoy vas en equilibrio",
        carga: "hoy vas con carga",
        "mucha-carga": "hoy vas con mucha carga",
      };
  return `Fondo menos fatiga: ${que[estadoDeFrescura(tsb)]}`;
}

/** «+3» · «−18» · «0», con el signo menos de verdad. */
export function conSigno(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `\u2212${Math.abs(n)}`;
  return "0";
}

export interface GraficaDeForma {
  ancho: number;
  alto: number;
  /** `d` de la línea de fondo (CTL) y su relleno hasta abajo. */
  ctl: string;
  ctlRelleno: string;
  atl: string;
  /** El punto de hoy de cada línea. */
  finCtl: { x: number; y: number };
  finAtl: { x: number; y: number };
  /** Tres líneas guía horizontales (y). */
  guias: number[];
  /** Cuatro fechas del eje: la primera, dos intermedias y «Hoy». */
  eje: { x: number; texto: string }[];
  hoy: { ctl: number; atl: number; tsb: number };
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function fechaCorta(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES[m - 1]}`;
}

function ruta(puntos: readonly { x: number; y: number }[]): string {
  return puntos.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
}

/**
 * La gráfica de las últimas `dias` (42 = 6 semanas). `null` con menos de dos
 * puntos: no hay línea que dibujar.
 */
export function graficaDeForma(
  serie: readonly PuntoDeLaPmc[],
  /** `hasta`: la serie acaba en un día pasado; el eje lo nombra en vez de «Hoy». */
  opciones: { dias?: number; ancho?: number; alto?: number; hasta?: string } = {},
): GraficaDeForma | null {
  const dias = opciones.dias ?? 42;
  const ancho = opciones.ancho ?? 320;
  const alto = opciones.alto ?? 120;
  const puntos = serie.slice(-dias);
  if (puntos.length < 2) return null;

  const valores = puntos.flatMap((p) => [p.ctl, p.atl]);
  const min = Math.max(0, Math.floor(Math.min(...valores) - 6));
  const max = Math.ceil(Math.max(...valores) + 6);
  const margenArriba = 6;
  const util = alto - margenArriba;
  const x = (i: number) => (i / (puntos.length - 1)) * ancho;
  const y = (v: number) => margenArriba + util - ((v - min) / Math.max(1, max - min)) * util;

  const pc = puntos.map((p, i) => ({ x: x(i), y: y(p.ctl) }));
  const pa = puntos.map((p, i) => ({ x: x(i), y: y(p.atl) }));
  const ultimo = puntos[puntos.length - 1];
  const n = puntos.length - 1;
  const eje = [0, Math.round(n / 3), Math.round((2 * n) / 3)].map((i) => ({ x: x(i), texto: fechaCorta(puntos[i].date) }));
  eje.push({ x: ancho, texto: opciones.hasta ? fechaCorta(opciones.hasta) : "Hoy" });

  return {
    ancho,
    alto,
    ctl: ruta(pc),
    ctlRelleno: `${ruta(pc)} L${ancho} ${alto} L0 ${alto} Z`,
    atl: ruta(pa),
    finCtl: pc[pc.length - 1],
    finAtl: pa[pa.length - 1],
    guias: [0.25, 0.55, 0.85].map((f) => margenArriba + util * f),
    eje,
    hoy: { ctl: Math.round(ultimo.ctl), atl: Math.round(ultimo.atl), tsb: Math.round(ultimo.tsb) },
  };
}
