/**
 * EL TIEMPO EN CADA ZONA DE PULSO de una actividad que no lo trae hecho (un
 * .FIT subido a mano). Las de intervals.icu llegan ya contadas en 5 zonas, y
 * 5 son las que lee toda la app (Z1 a Z5: `bucketToZone`, Analítica, la ficha).
 *
 * Los límites son los de Friel, en % del pulso de umbral (LTHR) y distintos en
 * bici y a pie; es lo más parecido a lo que trae intervals.icu, que también
 * parte del umbral:
 *
 *   · a pie y en el agua: <85 · 85-89 · 90-94 · 95-99 · 100 o más
 *   · en bici:            <81 · 81-89 · 90-93 · 94-99 · 100 o más
 *
 * Sin umbral se estima del pulso máximo con el MISMO estimador que ya usa la
 * app (`lib/athlete/threshold-hr.ts`). Sin ninguno de los dos no hay zonas: no
 * se inventan con una fórmula de la edad. Puro.
 */
import { estimarUmbralHr, type SexoAtleta } from "@/lib/athlete/threshold-hr";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { PAUSA_S } from "./serie";
import type { StreamsCompactos } from "./streams";
import type { ZoneBucket } from "./zones";

/** Dónde empieza cada zona de la 2 a la 5, como fracción del pulso de umbral. */
export const LIMITES_DE_PULSO: Readonly<Record<"bici" | "resto", readonly [number, number, number, number]>> = {
  bici: [0.81, 0.9, 0.94, 1],
  resto: [0.85, 0.9, 0.95, 1],
};

export interface AnclaDePulso {
  thresholdHr: number | null;
  maxHr: number | null;
  sexo?: SexoAtleta;
}

/** El pulso de umbral con el que se cuentan las zonas; `null` = no hay con qué. */
export function umbralDePulso(ancla: AnclaDePulso): number | null {
  const u = ancla.thresholdHr;
  if (u != null && Number.isFinite(u) && u > 0) return u;
  return estimarUmbralHr(ancla.maxHr, ancla.sexo ?? "desconocido")?.lpm ?? null;
}

/**
 * Los segundos que vale cada muestra: su hueco desde la anterior, salvo una
 * pausa, que vale un cubo (la regla de `porSegundo`). En la piscina muchos
 * relojes dejan UNA muestra por largo (cada 25-60 s): ahí un hueco así es lo
 * normal y no una pausa, y con el tope de siempre 8 minutos salían 18 segundos.
 * Por eso el tope sube a tres veces el hueco habitual (la mediana).
 */
function segundosDeCadaMuestra(n: number, t: readonly number[] | null | undefined, bucketS: number): number[] {
  if (!t || t.length !== n) return Array.from({ length: n }, () => bucketS);
  const huecos = t.map((x, i) => (i === 0 ? bucketS : x - t[i - 1]));
  const enOrden = huecos.slice(1).sort((a, b) => a - b);
  const tope = Math.max(PAUSA_S, 3 * (enOrden[Math.floor(enOrden.length / 2)] ?? 0));
  return huecos.map((h) => (h > 0 && h <= tope ? h : bucketS));
}

/** Los 5 cubos (`min`, `max` y segundos; el último, abierto: `max` −1). `null` sin pulso o sin ancla. */
export function zonasDePulsoDeLaSerie(
  streams: Pick<StreamsCompactos, "heartrate" | "sampled_at_s" | "bucket_s"> | null | undefined,
  ancla: AnclaDePulso,
  disciplina: DisciplineCode | null,
): ZoneBucket[] | null {
  const umbral = umbralDePulso(ancla);
  if (!umbral || !streams?.heartrate?.length) return null;
  const cortes = LIMITES_DE_PULSO[disciplina === "ciclismo" ? "bici" : "resto"].map((f) => Math.round(f * umbral));
  const tiempo = [0, 0, 0, 0, 0];
  const segundos = segundosDeCadaMuestra(streams.heartrate.length, streams.sampled_at_s, streams.bucket_s);
  for (const [i, v] of streams.heartrate.entries()) {
    if (!Number.isFinite(v) || v <= 0) continue;
    let z = 0;
    while (z < cortes.length && v >= cortes[z]) z++;
    tiempo[z] += segundos[i];
  }
  if (!tiempo.some((t) => t > 0)) return null;
  return tiempo.map((time, i) => ({ min: i === 0 ? 0 : cortes[i - 1], max: cortes[i] ?? -1, time: Math.round(time) }));
}
