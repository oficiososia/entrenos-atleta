/**
 * panel-de-hoy.ts — LAS CIFRAS del panel de «Hoy» (29-oct-2026, «compárala con
 * TrainingPeaks»): «Tu forma», «Tu próxima carrera» y «Esta semana».
 *
 * No calcula NADA de entreno por su cuenta. Cada número sale de una función que
 * ya existía y que usa otra pantalla:
 *   · la semana y cada uno de sus días: `resumenDeLaSemana` (la del calendario;
 *     un día es una «semana» de una fecha), así «6:40 de 8:30 h» es la MISMA
 *     cifra en Hoy y en Calendario;
 *   · el cumplimiento: el `compliance` que ya trae cada entreno del calendario
 *     (`lib/athlete/calendar.ts`), contado; las actividades sueltas son «sin plan»;
 *   · la forma: los puntos del PMC (`getPmcForecastForAthlete`), el de hoy y el
 *     de hace siete días;
 *   · la carrera: los objetivos (`fetchMyGoalEvents`) y su cuenta atrás
 *     (`eventCountdownLabel`, la de /objetivos).
 *
 * PURO; lo prueba `panel-de-hoy.test.ts`. La semana la usa `resumen-semanal.ts`
 * («Tu semana» en Hoy y `/calendario/semana`); la carrera, `app/(app)/page.tsx`.
 */

import type { CalendarComplianceKind, CalendarDay } from "./calendar";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import {
  resumenDeLaSemana,
  type LecturaDeForma,
  type PuntoDeForma,
} from "./semana-del-calendario";
import { sumarDias } from "./vista-del-calendario";

/* ───────────────────────────────────────────────────────────  Tu forma */

export interface CifraDeForma {
  valor: number;
  /** Cambio en 7 días (valor de hoy − el de hace 7); `null` sin punto con qué comparar. */
  delta: number | null;
}

export interface FormaConTendencia {
  /** La fecha del punto (el último real: hoy, o el último día con PMC). */
  fecha: string;
  ctl: CifraDeForma;
  atl: CifraDeForma;
  tsb: CifraDeForma;
}

/**
 * CTL · ATL · TSB del último punto REAL del PMC (el mismo que la leyenda de la
 * PMC completa: «el último histórico») y su cambio en siete días. Sin puntos,
 * `null`: el panel no enseña ceros que no son.
 */
export function formaConTendencia(
  historico: ReadonlyArray<{ date: string } & PuntoDeForma>,
): FormaConTendencia | null {
  const ultimo = historico[historico.length - 1];
  if (!ultimo) return null;
  const haceSiete = historico.find((p) => p.date === sumarDias(ultimo.date, -7)) ?? null;
  const cifra = (k: "ctl" | "atl" | "tsb"): CifraDeForma => ({
    valor: Math.round(ultimo[k]),
    delta: haceSiete ? Math.round(ultimo[k]) - Math.round(haceSiete[k]) : null,
  });
  return { fecha: ultimo.date, ctl: cifra("ctl"), atl: cifra("atl"), tsb: cifra("tsb") };
}

/* ──────────────────────────────────────────────────────  Esta semana */

export type MedidaDelPanel = "tiempo" | "distancia" | "tss";

/** Una medida, en números: segundos, metros o TSS. */
export interface Medidas {
  tiempo: number;
  distancia: number;
  tss: number;
}

export interface DiaDelPanel {
  iso: string;
  esHoy: boolean;
  plan: Medidas;
  /** `null` = el día aún no ha llegado (no hay hecho, ni cero). */
  hecho: Medidas | null;
  /** El TSS hecho de ese día no se sabe (sin PMC): la barra no lo inventa. */
  tssDesconocido: boolean;
  /** Los deportes del día, para el nombre accesible de la barra. */
  deportes: DisciplineCode[];
}

/** Los estados que se cuentan, en el orden de la fila. `pending` no: aún no ha pasado. */
export const ESTADOS_CONTADOS = ["ok", "partial", "off", "missed", "sin-dato", "hecho", "unplanned"] as const;
export type EstadoContado = (typeof ESTADOS_CONTADOS)[number];

export interface SemanaDelPanel {
  plan: Medidas;
  /** `null` en una semana que aún no ha empezado. */
  hecho: Medidas | null;
  /** El TSS hecho de la semana no se pudo leer (sin PMC). */
  tssDesconocido: boolean;
  dias: DiaDelPanel[];
  cumplimiento: Record<EstadoContado, number>;
  /** Entrenos que quedan por hacer (pendientes de hoy en adelante). */
  porHacer: number;
}

function medidasDe(r: ReturnType<typeof resumenDeLaSemana>): { plan: Medidas; hecho: Medidas | null; tssDesconocido: boolean } {
  const hecho =
    r.volumen.hecho == null
      ? null
      : { tiempo: r.volumen.hecho, distancia: r.distancia.hecho ?? 0, tss: r.tss.hecho ?? 0 };
  return {
    plan: { tiempo: r.volumen.plan, distancia: r.distancia.plan, tss: r.tss.plan },
    hecho,
    tssDesconocido: hecho != null && r.tss.hecho == null,
  };
}

/**
 * La semana `dias` (lunes → domingo) para el panel: los totales y cada día con
 * `resumenDeLaSemana`, y el cumplimiento contado sobre el `compliance` de cada
 * entreno ya pasado.
 */
export function semanaDelPanel(
  dias: readonly string[],
  porFecha: ReadonlyMap<string, CalendarDay>,
  hoy: string,
  forma: LecturaDeForma,
): SemanaDelPanel {
  const total = medidasDe(resumenDeLaSemana(dias, porFecha, hoy, forma));

  const cumplimiento = Object.fromEntries(ESTADOS_CONTADOS.map((k) => [k, 0])) as Record<EstadoContado, number>;
  let porHacer = 0;
  const contar = (k: CalendarComplianceKind) => {
    if (k === "pending") porHacer += 1;
    else cumplimiento[k] += 1;
  };

  const porDia: DiaDelPanel[] = dias.map((iso) => {
    const dia = porFecha.get(iso);
    for (const a of dia?.assignments ?? []) contar(a.compliance);
    if (iso <= hoy) cumplimiento.unplanned += dia?.loose_activities.length ?? 0;
    const m = medidasDe(resumenDeLaSemana([iso], porFecha, hoy, forma));
    const deportes = new Set<DisciplineCode>();
    for (const a of dia?.assignments ?? []) if (a.discipline_code) deportes.add(a.discipline_code);
    return { iso, esHoy: iso === hoy, ...m, deportes: [...deportes] };
  });

  return { ...total, dias: porDia, cumplimiento, porHacer };
}

/* ──────────────────────────────────────────────  Tu próxima carrera */

export interface EventoParaElPanel {
  id: string;
  event_date: string;
  name: string;
  priority: "A" | "B" | "C";
}

/**
 * La carrera más cercana de hoy en adelante (de cualquier prioridad: la que
 * viene es la que viene) y cuántas hay por delante, ella incluida.
 */
export function proximaCarrera<E extends EventoParaElPanel>(
  eventos: readonly E[],
  hoy: string,
): { siguiente: E | null; proximas: number } {
  const futuras = eventos
    .filter((e) => e.event_date >= hoy)
    .sort((a, b) => a.event_date.localeCompare(b.event_date));
  return { siguiente: futuras[0] ?? null, proximas: futuras.length };
}
