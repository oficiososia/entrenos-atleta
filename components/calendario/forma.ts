/**
 * forma.ts — «Tu forma» de la agenda del Calendario: las tres cifras del día
 * elegido (Forma CTL, Fatiga ATL y Frescura TSB), la frase que explica el
 * momento y la ventana de la gráfica (cinco semanas hacia atrás y dos de
 * previsión con el plan). PURO; lo pinta `tarjeta-de-forma.tsx`.
 *
 * La serie llega del PMC del servidor (`getPmcForecastForAthlete`): lo real
 * hasta hoy y, después, la previsión de lo que hay puesto. Lo posterior a hoy
 * es PREVISIÓN y se dice («≈ 62», «previsión al 30 dic»).
 */
import { sumarDias } from "@/lib/athlete/vista-del-calendario";

export interface PuntoDeLaForma {
  /** `AAAA-MM-DD`. */
  f: string;
  ctl: number;
  atl: number;
  tsb: number;
}

export type MomentoDeLaForma = "mucha-carga" | "cargando" | "equilibrio" | "fresco";

/** El momento según la frescura: los mismos cortes que el mockup (−25, −10, +5). */
export function momentoDeLaForma(tsb: number): MomentoDeLaForma {
  if (tsb < -25) return "mucha-carga";
  if (tsb < -10) return "cargando";
  if (tsb <= 5) return "equilibrio";
  return "fresco";
}

/** La frase de la tarjeta: en negrita el titular y, detrás, qué significa. */
export function fraseDeLaForma(tsb: number, prevision: boolean): { titular: string; texto: string } {
  if (prevision) {
    return tsb < -10
      ? { titular: "Previsión con tu plan.", texto: "Seguirás cargando hasta el descanso." }
      : { titular: "Previsión con tu plan.", texto: "La frescura vuelve a subir: buena señal para competir." };
  }
  switch (momentoDeLaForma(tsb)) {
    case "mucha-carga":
      return { titular: "Mucha carga acumulada.", texto: "Si notas las piernas pesadas, díselo a tu entrenador." };
    case "cargando":
      return { titular: "Estás cargando.", texto: "La fatiga va por delante de la forma: es lo normal en semanas de volumen." };
    case "equilibrio":
      return { titular: "En equilibrio.", texto: "Asimilas lo que entrenas." };
    case "fresco":
    default:
      return { titular: "Estás fresco.", texto: "Buen momento para competir o para hacer un test." };
  }
}

/** Días antes y después del elegido que enseña la gráfica. */
export const DIAS_ATRAS = 35;
export const DIAS_DELANTE = 14;

/**
 * Los puntos de la gráfica alrededor de `dia`, en orden y sin huecos que
 * inventar: solo los días que el PMC trae. `corte` es el índice del último día
 * real (hoy o antes); lo que va detrás es previsión.
 */
export function ventanaDeLaForma(
  serie: readonly PuntoDeLaForma[],
  dia: string,
  hoy: string,
): { puntos: PuntoDeLaForma[]; corte: number; elegido: number } {
  const desde = sumarDias(dia, -DIAS_ATRAS);
  const hasta = sumarDias(dia, DIAS_DELANTE);
  const puntos = serie.filter((p) => p.f >= desde && p.f <= hasta).sort((a, b) => (a.f < b.f ? -1 : a.f > b.f ? 1 : 0));
  let corte = -1;
  puntos.forEach((p, i) => {
    if (p.f <= hoy) corte = i;
  });
  return { puntos, corte, elegido: puntos.findIndex((p) => p.f === dia) };
}

/** «60», «−14» (con el signo menos de verdad, como en el mockup). */
export function cifraDeLaForma(v: number): string {
  const r = Math.round(v);
  return r < 0 ? `−${Math.abs(r)}` : String(r);
}
