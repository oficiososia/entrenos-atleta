/**
 * COMPARAR DOS PASOS POR UN SEGMENTO (encargo del 20-dic-2026): no solo cuánto
 * más rápido fue uno que otro (eso ya lo dice la columna Δ), sino DÓNDE se
 * ganó o se perdió. El segmento se parte en tramos iguales y, de cada paso, se
 * mide el tiempo de cada tramo en su traza resumida
 * (`lib/actividades/traza-resumida.ts`), que trae el reloj y la distancia en
 * cada vértice.
 *
 * Cada paso se mide sobre SU distancia (la del reloj ese día, que difiere un
 * poco de la del segmento): el tramo k va de k/n a (k+1)/n de lo que recorrió
 * entre las dos puertas. Así los dos pasos se parten en los mismos sitios del
 * terreno aunque un reloj mida un 1 % más.
 *
 * PURO, con su test al lado.
 */
import type { TrazaResumida } from "@/lib/actividades/traza-resumida";

import { instanteALaDistancia } from "./medidas";

/** Lo que hace falta de un paso guardado: cuándo cruzó la salida dentro de su actividad y cuánto recorrió. */
export interface PasoParaComparar {
  t_inicio_s: number;
  distancia_m: number;
}

export interface TramoComparado {
  /** Desde y hasta dónde del segmento (m, sobre su largo). */
  desdeM: number;
  hastaM: number;
  /** Lo que tardó cada paso en el tramo (s). */
  aS: number;
  bS: number;
  /** Lo que B lleva de más (+) o de menos (−) respecto a A al acabar el tramo (s). */
  acumuladoS: number;
}

/** Tramos: unos 1 km, entre 4 y 10 (una cuesta de 400 m va en tramos de 100 m; un puerto de 20 km, de 2 km). */
export function cuantosTramos(largoM: number): number {
  return Math.max(4, Math.min(10, Math.round(largoM / 1000)));
}

/** La distancia acumulada al instante `t` (s), interpolada entre vértices. */
export function distanciaAlTiempo(traza: TrazaResumida, t: number): number {
  const { t_s, d_m } = traza;
  const n = t_s.length;
  if (n === 0) return 0;
  if (t <= t_s[0]) return d_m[0];
  if (t >= t_s[n - 1]) return d_m[n - 1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t_s[mid] <= t) lo = mid;
    else hi = mid;
  }
  const dt = t_s[hi] - t_s[lo];
  return dt > 0 ? d_m[lo] + ((d_m[hi] - d_m[lo]) * (t - t_s[lo])) / dt : d_m[lo];
}

/** El reloj (s desde el inicio de la actividad) en cada corte de los `n` tramos del paso: n + 1 instantes. */
export function cortesDelPaso(traza: TrazaResumida, paso: PasoParaComparar, n: number): number[] | null {
  if (!(paso.distancia_m > 0) || n < 1 || traza.t_s.length < 2) return null;
  const d0 = distanciaAlTiempo(traza, paso.t_inicio_s);
  const cortes = [paso.t_inicio_s];
  for (let k = 1; k <= n; k++) {
    const t = instanteALaDistancia(traza, d0 + (paso.distancia_m * k) / n, "llega").t_s;
    if (!(t >= cortes[k - 1])) return null;
    cortes.push(t);
  }
  return cortes;
}

/** Los dos pasos, tramo a tramo; `null` si alguno no se puede partir (traza rota, paso fuera de ella). */
export function compararPasos(
  trazaA: TrazaResumida,
  pasoA: PasoParaComparar,
  trazaB: TrazaResumida,
  pasoB: PasoParaComparar,
  largoM: number,
  n: number = cuantosTramos(largoM),
): TramoComparado[] | null {
  const a = cortesDelPaso(trazaA, pasoA, n);
  const b = cortesDelPaso(trazaB, pasoB, n);
  if (!a || !b) return null;
  const tramos: TramoComparado[] = [];
  let acumulado = 0;
  for (let k = 0; k < n; k++) {
    const aS = a[k + 1] - a[k];
    const bS = b[k + 1] - b[k];
    acumulado += bS - aS;
    tramos.push({
      desdeM: Math.round((largoM * k) / n),
      hastaM: Math.round((largoM * (k + 1)) / n),
      aS: Math.round(aS * 10) / 10,
      bS: Math.round(bS * 10) / 10,
      acumuladoS: Math.round(acumulado * 10) / 10,
    });
  }
  return tramos;
}
