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
import { porSegundo } from "./serie";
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
  for (const v of porSegundo(streams.heartrate, streams.sampled_at_s, streams.bucket_s)) {
    if (!Number.isFinite(v) || v <= 0) continue;
    let z = 0;
    while (z < cortes.length && v >= cortes[z]) z++;
    tiempo[z] += streams.bucket_s;
  }
  if (!tiempo.some((t) => t > 0)) return null;
  return tiempo.map((time, i) => ({ min: i === 0 ? 0 : cortes[i - 1], max: cortes[i] ?? -1, time: Math.round(time) }));
}
