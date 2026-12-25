/**
 * cifras-de-la-sesion.ts — LAS CIFRAS GRANDES de una sesión: «60 min · 11,2 km
 * · 74 TSS». PURO. Las piden las dos pantallas que enseñan una sesión en
 * grande, y por eso viven aquí y en ningún otro sitio: el héroe de «Hoy»
 * (`components/hoy/view-model.ts`) y, hasta el 23-dic-2026, el héroe del
 * detalle del día (la tarjeta antigua; la ficha de hoy comparte la regla). Hasta el 2-nov cada una tenía su cuenta
 * y no coincidían («60 min» en Hoy y «1h» en el detalle; «2 min» y «≈1 min»,
 * porque una redondeaba y la otra truncaba).
 *
 * Qué cifras salen:
 *   · PENDIENTE: lo planificado que haya — duración, distancia, TSS — y, en
 *     fuerza, cuántos ejercicios.
 *   · HECHA con actividad del reloj: lo hecho (tiempo, distancia, pulso medio),
 *     con lo planificado en la etiqueta («de 60 min»). Si falta una medida
 *     hecha pero estaba planificada, va lo planificado con su etiqueta.
 *   · MARCADA SIN DATOS DEL RELOJ: lo planificado con `segunPlan` (se pinta con
 *     «≈» delante: no se sabe lo que hizo, se supone el plan).
 *
 * Lo que no tiene dato no sale: nunca un «—» de relleno.
 *
 * La duración se REDONDEA al minuto: en minutos por debajo de la hora
 * («45 min», «59 min») y en horas desde ella («1:00 h», «1:10 h», «2:05 h»):
 * la cifra va grande y su unidad aparte, así que «1 h 10 min» no cabe como
 * UNA cifra. Es la MISMA regla que la ficha de la sesión (`partesDeDuracion`,
 * `lib/detalle-sesion/pasos.ts`), desde el 23-dic-2026: antes el corte estaba
 * en hora y media y una sesión de 70 min decía «70 min» en Hoy y «1:10 h» en
 * su ficha. `formatDuration` (`lib/actividades/format.ts`) no se
 * toca: trunca y su forma («1h 0min») tiene otros dueños.
 */
import type { AthleteAssignment } from "@/lib/athlete/queries";
import { formatDistance, formatHR } from "@/lib/actividades/format";

import type { DisciplineCode } from "./stringify";

/** Una cifra: «11,2» grande, «km» pequeño al lado y qué es debajo. */
export interface CifraDeSesion {
  valor: string;
  unidad: string;
  /** Qué es («duración», «distancia»…) o, siendo lo hecho, lo planificado («de 60 min»). */
  etiqueta: string;
  /** Marcada sin datos del reloj: lo hecho se supone el plan; se pinta con «≈». */
  segunPlan?: boolean;
}

/** Lo que hace falta de la sesión: sale tal cual de `AthleteAssignment`. */
export interface SesionParaCifras {
  disciplina: DisciplineCode | null;
  plan: { duracionS: number | null; distanciaM: number | null; tss: number | null };
  /** Ejercicios de fuerza de la sesión (0 si no es de fuerza). */
  ejercicios: number;
  /** La marcó hecha y no llegó ninguna actividad. */
  sinDatosDelReloj: boolean;
  /** La actividad con la que casó, o `null`. */
  hecha: { tiempoS: number | null; distanciaM: number | null; pulsoMedio: number | null } | null;
}

/** Duración redondeada al minuto: «45 min» por debajo de la hora, «1:10 h» desde ella. */
export function cifraDeDuracion(segundos: number): { valor: string; unidad: string } {
  if (segundos < 30) return { valor: String(Math.round(segundos)), unidad: "s" };
  const minutos = Math.round(segundos / 60);
  if (minutos < 60) return { valor: String(minutos), unidad: "min" };
  const h = Math.floor(minutos / 60);
  return { valor: `${h}:${String(minutos % 60).padStart(2, "0")}`, unidad: "h" };
}

/** «11,2 km» → «11,2» y «km»: la cifra y la unidad del formateador de siempre. */
function partir(texto: string): { valor: string; unidad: string } {
  const i = texto.lastIndexOf(" ");
  return i < 0 ? { valor: texto, unidad: "" } : { valor: texto.slice(0, i), unidad: texto.slice(i + 1) };
}

const enTexto = (c: { valor: string; unidad: string }) => `${c.valor} ${c.unidad}`;

/** Las cifras grandes de la sesión, en este orden: tiempo, distancia y lo tercero (pulso, TSS o ejercicios). */
export function cifrasDeLaSesion(s: SesionParaCifras): CifraDeSesion[] {
  const planT = s.plan.duracionS && s.plan.duracionS > 0 ? cifraDeDuracion(s.plan.duracionS) : null;
  const planD =
    s.plan.distanciaM && s.plan.distanciaM > 0 ? partir(formatDistance(s.plan.distanciaM, s.disciplina)) : null;
  const out: CifraDeSesion[] = [];

  if (s.hecha) {
    const { tiempoS, distanciaM, pulsoMedio } = s.hecha;
    if (tiempoS != null && tiempoS > 0) {
      out.push({ ...cifraDeDuracion(tiempoS), etiqueta: planT ? `de ${enTexto(planT)}` : "tiempo" });
    } else if (planT) {
      out.push({ ...planT, etiqueta: "planificado" });
    }
    if (distanciaM != null && distanciaM > 0) {
      out.push({
        ...partir(formatDistance(distanciaM, s.disciplina)),
        etiqueta: planD ? `de ${enTexto(planD)}` : "distancia",
      });
    } else if (planD) {
      out.push({ ...planD, etiqueta: "planificado" });
    }
    if (pulsoMedio) out.push({ ...partir(formatHR(pulsoMedio)), etiqueta: "pulso medio" });
    return out;
  }

  if (s.sinDatosDelReloj) {
    if (planT) out.push({ ...planT, etiqueta: "según el plan", segunPlan: true });
    if (planD) out.push({ ...planD, etiqueta: "según el plan", segunPlan: true });
    return out;
  }

  if (planT) out.push({ ...planT, etiqueta: "duración" });
  if (planD) out.push({ ...planD, etiqueta: "distancia" });
  if (s.plan.tss != null && s.plan.tss > 0) out.push({ valor: String(Math.round(s.plan.tss)), unidad: "TSS", etiqueta: "carga" });
  // La fuerza no tiene duración ni perfil de zonas: dice cuántos ejercicios son.
  if (s.ejercicios > 0) {
    out.push({ valor: String(s.ejercicios), unidad: s.ejercicios === 1 ? "ejercicio" : "ejercicios", etiqueta: "fuerza" });
  }
  return out;
}

/* ───────────────────────────────────────────────  De dónde salen (QA 9-nov) */

/**
 * De dónde salen las cifras de lo HECHO, dicho en una línea bajo las cifras
 * («según plan / según reloj», QA 9-nov, el escéptico). UN sitio para el texto:
 * lo pintan «Hoy» (`components/hoy/hoy-screen.tsx`) y las fichas de Actividades
 * (`components/actividades/activity-card.tsx`). «Sin datos del reloj» (marcada
 * hecha sin actividad) tiene su propia marca: `SinDatosDelReloj`.
 */
export const SEGUN_TU_RELOJ = "Según tu reloj";
/** Llegó la actividad del reloj pero sin tiempo, distancia ni pulso. */
export const RELOJ_SIN_CIFRAS = "De tu reloj, sin cifras";
/** Solo existe en TrainingPeaks (historial de antes del plan). */
export const SEGUN_TRAININGPEAKS = "Según TrainingPeaks";

/**
 * La línea de procedencia de una sesión hecha, o `null` si no toca (no está
 * hecha con actividad: pendiente, o marcada sin datos del reloj).
 */
export function fuenteDeLoHecho(hecha: SesionParaCifras["hecha"]): string | null {
  if (!hecha) return null;
  const conCifras = (hecha.tiempoS ?? 0) > 0 || (hecha.distanciaM ?? 0) > 0 || (hecha.pulsoMedio ?? 0) > 0;
  return conCifras ? SEGUN_TU_RELOJ : RELOJ_SIN_CIFRAS;
}

/** Lo hecho de una asignación: la PRIMERA actividad con la que casó. */
function hechaDe(a: AthleteAssignment): SesionParaCifras["hecha"] {
  const hecha = a.actividades_emparejadas[0]?.activity ?? null;
  return hecha
    ? { tiempoS: hecha.moving_time_s, distanciaM: hecha.distance_m, pulsoMedio: hecha.average_heartrate }
    : null;
}

/** `fuenteDeLoHecho` de una asignación tal cual llega. */
export function fuenteDeLaAsignacion(a: AthleteAssignment): string | null {
  return fuenteDeLoHecho(hechaDe(a));
}

/**
 * Las cifras de una asignación tal cual llega (`fetchMyAssignments`), con la
 * PRIMERA actividad con la que casó como lo hecho. Es la puerta que usan las
 * dos pantallas: así las dos parten exactamente de lo mismo.
 */
export function cifrasDeLaAsignacion(a: AthleteAssignment): CifraDeSesion[] {
  return cifrasDeLaSesion({
    disciplina: a.discipline_code,
    plan: {
      duracionS: a.planned?.duration_s ?? null,
      distanciaM: a.planned?.distance_m ?? null,
      tss: a.planned_tss,
    },
    ejercicios: a.strength.length,
    sinDatosDelReloj: a.sin_datos_del_reloj,
    hecha: hechaDe(a),
  });
}
