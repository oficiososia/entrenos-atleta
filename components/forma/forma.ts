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

/** «con mucha carga» · «en equilibrio»: la frescura de un día en dos palabras. Sin género. */
export function comoVaLaFrescura(tsb: number): string {
  const que: Record<EstadoDeFrescura, string> = {
    fresco: "con frescura",
    equilibrio: "en equilibrio",
    carga: "con carga",
    "mucha-carga": "con mucha carga",
  };
  return que[estadoDeFrescura(tsb)];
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
  /**
   * Los puntos dibujados, con su día y sus cifras ya redondeadas: lo que lee
   * quien recorre la gráfica con el dedo o con las flechas (`FormaInteractiva`).
   */
  puntos: PuntoDibujado[];
  /** Dónde empieza la línea (x). 0 salvo con `arranque` y días vacíos al principio. */
  inicio: number;
}

/** Un día de la gráfica: su sitio en el lienzo y lo que valía. */
export interface PuntoDibujado {
  date: string;
  x: number;
  yCtl: number;
  yAtl: number;
  ctl: number;
  atl: number;
  tsb: number;
}

/** Cómo se rotula el eje: cuatro fechas (6 semanas), cada mes o cada trimestre. */
export type EjeDeForma = "fechas" | "meses" | "trimestres";

export interface OpcionesDeGrafica {
  dias?: number;
  ancho?: number;
  alto?: number;
  /**
   * Tope de puntos dibujados: por encima, se toman repartidos (el último
   * siempre). Un año son 365 días y a 320 px sobran tres de cada cuatro.
   */
  maxPuntos?: number;
  /** El rótulo del eje; `fechas` de serie. Los meses van en su sitio (x real). */
  eje?: EjeDeForma;
  /**
   * Quien acaba de empezar: los días del principio sin carga (fondo y fatiga
   * a cero) no se dibujan y la línea ocupa solo sus días, a la derecha.
   */
  arranque?: boolean;
  /** La serie acaba en un día pasado (`AAAA-MM-DD`): el eje lo nombra en vez de «Hoy». */
  hasta?: string;
}

/** Los rangos de la gráfica de Analítica (`forma-interactiva.tsx`). */
export type RangoDeForma = "6s" | "3m" | "ano";

/**
 * Qué ventana y qué eje pinta cada rango. Aquí, y no en el componente, para
 * que el test de la serie compartida (`serie.test.ts`) recorra el mismo
 * camino que la pantalla.
 */
export const OPCIONES_DE_RANGO: Record<RangoDeForma, OpcionesDeGrafica> = {
  "6s": { dias: 42, arranque: true },
  "3m": { dias: 90, eje: "meses", arranque: true },
  ano: { dias: 365, maxPuntos: 96, eje: "trimestres", arranque: true },
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** `2026-12-09` → «9 dic». */
export function fechaCorta(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES[m - 1]}`;
}

function ruta(puntos: readonly { x: number; y: number }[]): string {
  return puntos.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
}

/** `n` índices repartidos de `desde` a `hasta`, los dos incluidos. */
function repartidos(desde: number, hasta: number, n: number): number[] {
  const total = hasta - desde + 1;
  if (total <= n) return Array.from({ length: total }, (_, i) => desde + i);
  const paso = (total - 1) / (n - 1);
  return [...new Set(Array.from({ length: n }, (_, k) => desde + Math.round(k * paso)))];
}

/**
 * La gráfica de las últimas `dias` (42 = 6 semanas). `null` con menos de dos
 * puntos: no hay línea que dibujar. Con las opciones de serie pinta lo de
 * siempre (la tarjeta de Hoy); `maxPuntos`, `eje` y `arranque` son de la
 * gráfica con rango de Analítica.
 */
export function graficaDeForma(
  serie: readonly PuntoDeLaPmc[],
  opciones: OpcionesDeGrafica = {},
): GraficaDeForma | null {
  const dias = opciones.dias ?? 42;
  const ancho = opciones.ancho ?? 320;
  const alto = opciones.alto ?? 120;
  const ventana = serie.slice(-dias);
  if (ventana.length < 2) return null;

  // Con `arranque`, la línea empieza en el primer día con carga.
  const vacio = (p: PuntoDeLaPmc) => p.ctl === 0 && p.atl === 0;
  const primero = opciones.arranque ? Math.max(0, ventana.findIndex((p) => !vacio(p))) : 0;
  const n = ventana.length - 1;
  if (n - primero < 1) return null;
  const indices = opciones.maxPuntos ? repartidos(primero, n, Math.max(2, opciones.maxPuntos)) : repartidos(primero, n, n + 1);
  const puntos = indices.map((i) => ventana[i]);

  const valores = puntos.flatMap((p) => [p.ctl, p.atl]);
  const min = Math.max(0, Math.floor(Math.min(...valores) - 6));
  const max = Math.ceil(Math.max(...valores) + 6);
  const margenArriba = 6;
  const util = alto - margenArriba;
  const x = (i: number) => (i / n) * ancho;
  const y = (v: number) => margenArriba + util - ((v - min) / Math.max(1, max - min)) * util;

  const pc = puntos.map((p, k) => ({ x: x(indices[k]), y: y(p.ctl) }));
  const pa = puntos.map((p, k) => ({ x: x(indices[k]), y: y(p.atl) }));
  const ultimo = ventana[n];
  const inicio = x(primero);

  let eje: { x: number; texto: string }[];
  if (opciones.eje === "meses" || opciones.eje === "trimestres") {
    // El día 1 de cada mes (o de enero, abril, julio y octubre), en su sitio.
    eje = ventana.flatMap((p, i) => {
      const [, m, d] = p.date.split("-").map(Number);
      if (d !== 1 || (opciones.eje === "trimestres" && (m - 1) % 3 !== 0)) return [];
      return [{ x: x(i), texto: MESES[m - 1] }];
    });
  } else {
    eje = [0, Math.round(n / 3), Math.round((2 * n) / 3)].map((i) => ({ x: x(i), texto: fechaCorta(ventana[i].date) }));
  }
  eje.push({ x: ancho, texto: opciones.hasta ? fechaCorta(opciones.hasta) : "Hoy" });

  return {
    ancho,
    alto,
    ctl: ruta(pc),
    ctlRelleno: `${ruta(pc)} L${ancho} ${alto} L${inicio === 0 ? 0 : inicio.toFixed(1)} ${alto} Z`,
    atl: ruta(pa),
    finCtl: pc[pc.length - 1],
    finAtl: pa[pa.length - 1],
    guias: [0.25, 0.55, 0.85].map((f) => margenArriba + util * f),
    eje,
    hoy: { ctl: Math.round(ultimo.ctl), atl: Math.round(ultimo.atl), tsb: Math.round(ultimo.tsb) },
    puntos: puntos.map((p, k) => ({
      date: p.date,
      x: pc[k].x,
      yCtl: pc[k].y,
      yAtl: pa[k].y,
      ctl: Math.round(p.ctl),
      atl: Math.round(p.atl),
      tsb: Math.round(p.tsb),
    })),
    inicio,
  };
}

/** El punto dibujado más cercano a una x del lienzo (índice en `puntos`). */
export function puntoMasCercano(puntos: readonly PuntoDibujado[], x: number): number {
  let mejor = 0;
  for (let i = 1; i < puntos.length; i++) {
    if (Math.abs(puntos[i].x - x) < Math.abs(puntos[mejor].x - x)) mejor = i;
  }
  return mejor;
}

/** Cuántos días lleva con carga: del primero con algo (fondo o fatiga) a hoy. */
export function diasConForma(serie: readonly PuntoDeLaPmc[]): number {
  const primero = serie.findIndex((p) => p.ctl !== 0 || p.atl !== 0);
  return primero < 0 ? 0 : serie.length - primero;
}

/**
 * Con menos de 6 semanas de carga la forma es orientativa: el fondo (CTL)
 * tiene una constante de 42 días y aún va cogiendo altura.
 */
export function esFormaOrientativa(diasConCarga: number): boolean {
  return diasConCarga < 42;
}
