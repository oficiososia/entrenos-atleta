/**
 * resumen-semanal.ts — LO PREVISTO Y LO HECHO de una semana, y lo que se puede
 * decir de ella (27-dic-2026). Lo usan «Tu semana» en Hoy y la pantalla de la
 * semana (`/calendario/semana`). PURO; lo prueba `resumen-semanal.test.ts`.
 *
 * LAS CIFRAS NO SE CALCULAN AQUÍ: salen de `resumenDeLaSemana` y
 * `semanaDelPanel`, las del Calendario, a partir de los mismos días que él
 * (`diasDelCalendario`). La carga hecha, de `cargaDiaria`, la del PMC. Así la
 * misma semana dice lo mismo en las tres pantallas.
 *
 * LAS FRASES las escriben reglas, no una IA (`frasesDeLaSemana`): tres como
 * mucho, con las cifras de la semana. No felicitan ni regañan, no buscan
 * causas y no aconsejan. Y cuando puede faltar algo lo dicen: una semana sin
 * actividades puede ser una semana sin entrenar o una en la que no llegó nada.
 */
import { DISCIPLINE_META, esDeporteDeFuerza, sportToDiscipline } from "@/lib/actividades/discipline";
import type { TramoConDatos } from "@/lib/actividades/hecho-del-dia";
import { estimatePlannedTss, type CargaDelDia, type PhysiologyThresholds } from "@/lib/actividades/metrics";
import { duracionAlMinuto } from "@/lib/duracion";
import type { DisciplineCode } from "@/lib/workouts/stringify";

import type { CalendarActivity, CalendarComplianceKind, CalendarDay } from "./calendar";
import { diaDe, mediaDeLasAnteriores, type ActividadContada, type MediaDeLasAnteriores } from "./lo-hecho";
import { semanaDelPanel } from "./panel-de-hoy";
import type { ActividadLite, AthleteAssignment } from "./queries";
import { resumenDeLaSemana } from "./semana-del-calendario";
import { diasDeLaSemana, lunesDe, sumarDias, tituloDelDia } from "./vista-del-calendario";

/* ─────────────────────────────────────  Los días, como los del Calendario */

const SIN_UMBRALES: PhysiologyThresholds = { ftpWatts: null, thresholdHr: null, maxHr: null, thresholdPaceSPerKm: null, cssSwimSPer100m: null };

const delCalendario = (a: ActividadLite): CalendarActivity => ({
  id: a.id,
  name: a.name,
  sport_type: a.sport_type,
  discipline_code: sportToDiscipline(a.sport_type),
  moving_time_s: a.moving_time_s,
  distance_m: a.distance_m,
});

/**
 * Las sesiones y las actividades sueltas de la ventana, con la forma de los
 * días del Calendario (`fetchCalendarMonthOrThrow`): lo mismo que él leería.
 */
export function diasDelCalendario(
  asignaciones: readonly AthleteAssignment[],
  sueltas: readonly ActividadLite[],
): Map<string, CalendarDay> {
  const dias = new Map<string, CalendarDay>();
  const dia = (date: string): CalendarDay => {
    const d = dias.get(date) ?? { date, assignments: [], loose_activities: [] };
    dias.set(date, d);
    return d;
  };
  for (const a of asignaciones) {
    const primera = a.actividades_emparejadas[0]?.activity;
    dia(a.scheduled_date).assignments.push({
      id: a.id,
      status: a.status,
      discipline_code: a.discipline_code,
      title: a.title,
      tipo: a.tipo,
      structure: a.structure,
      planned: a.planned,
      planned_tss: estimatePlannedTss(a.structure, a.discipline_code, SIN_UMBRALES),
      primary_match: primera ? delCalendario(primera) : null,
      compliance: a.compliance.kind,
      compliance_pct: a.compliance.pct,
      scheduled_time: a.scheduled_time,
      strength: a.strength,
    });
  }
  for (const x of sueltas) dia(diaDe(x)).loose_activities.push(delCalendario(x));
  return dias;
}

/* ───────────────────────────────────────────────  La semana, en números */

export interface PrevistoYHecho {
  plan: number;
  hecho: number;
}

export type ClaveDeDeporte = DisciplineCode | "otros";

/** Lo previsto es `null` si a alguna sesión le falta el dato: media cifra no es un plan. */
export interface PrevistoSiSeSabe {
  plan: number | null;
  hecho: number;
}

export interface DeporteDeLaSemana {
  clave: ClaveDeDeporte;
  /** «Natación», «Ciclismo», «Carrera»; lo demás, «Fuerza», «Otros» o «Fuerza y otros». */
  nombre: string;
  /** Segundos. */
  tiempo: PrevistoYHecho;
  /** Metros; `null` en la fuerza y lo que no tiene deporte del plan. */
  distancia: PrevistoSiSeSabe | null;
  /** TSS; `null` si no la tiene (la fuerza) o si no se pudo leer. */
  carga: PrevistoSiSeSabe | null;
}

export interface DiaDeLaSemana {
  iso: string;
  esHoy: boolean;
  /** Segundos previstos. */
  plan: number;
  /** Segundos hechos; `null` = el día no ha llegado. */
  hecho: number | null;
}

/**
 * ¿Puede faltar algo? `callado`: nada desde `ultima`; `antes`: la semana (o
 * parte) es anterior a su primera actividad; `ninguna`: hay sesiones pasadas y
 * no consta ninguna actividad.
 */
export type EstadoDeLosDatos =
  | { tipo: "al-dia" }
  | { tipo: "callado"; ultima: string }
  | { tipo: "antes"; primera: string }
  | { tipo: "ninguna" };

export interface ResumenSemanal {
  lunes: string;
  domingo: string;
  enCurso: boolean;
  /** Hay alguna sesión prevista. Sin ellas se compara con las semanas anteriores. */
  conPlan: boolean;
  tiempo: PrevistoYHecho;
  /** Sesiones previstas sin duración: lo previsto es «al menos». */
  sinDuracion: number;
  /** TSS; `null` si no se pudo leer o no se pidió. */
  carga: PrevistoSiSeSabe | null;
  sesiones: { previstas: number; hechas: number; porHacer: number; marcadasSinDatos: number };
  /** Cuántas actividades hay de esos días. */
  actividades: number;
  deportes: DeporteDeLaSemana[];
  dias: DiaDeLaSemana[];
  media: MediaDeLasAnteriores | null;
  datos: EstadoDeLosDatos;
}

/** Días enteros seguidos sin nada para avisar de que quizá falten datos. Hoy no cuenta: no ha acabado. */
const DIAS_DE_SILENCIO = 3;

const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** De una sesión, lo que hace falta para saber si sus días están claros. */
export interface SesionDeLosDatos {
  scheduled_date: string;
  status: string;
  compliance: CalendarComplianceKind;
}

/** Las sesiones de unos días del Calendario, como las pide la regla. */
export function sesionesDeLosDias(dias: Iterable<CalendarDay>): SesionDeLosDatos[] {
  return [...dias].flatMap((d) => d.assignments.map((a) => ({ scheduled_date: d.date, status: a.status, compliance: a.compliance })));
}

/**
 * ¿Los días callados son descanso del plan? Lo son si cada una de sus semanas
 * tiene sesiones (hay plan, y sus días libres son descanso) y ninguna de las
 * que tocaban está en duda. Sin plan no se puede saber.
 */
function descansoDelPlan(sesiones: readonly SesionDeLosDatos[], ultima: string, fin: string): boolean {
  if (sesiones.some((s) => s.compliance === "sin-dato" && s.scheduled_date > ultima && s.scheduled_date <= fin)) return false;
  const conPlan = new Set(sesiones.map((s) => lunesDe(s.scheduled_date)));
  for (let l = lunesDe(sumarDias(ultima, 1)); l <= fin; l = sumarDias(l, 7)) if (!conPlan.has(l)) return false;
  return true;
}

/**
 * La regla de los datos que pueden faltar, una para toda la app: tres días
 * enteros sin nada, o alguna sesión pasada de la que no se sabe. «Tu semana» la usa para su
 * semana y «Tu forma», para hoy (`datos-de-la-forma.ts`).
 */
export function estadoDeLosDatos({
  lunes,
  hoy,
  tramo,
  sinDato,
  sesiones = [],
}: {
  lunes: string;
  hoy: string;
  /** `undefined` = no se pudo leer: no se dice nada. */
  tramo: TramoConDatos | null | undefined;
  /** Sesiones ya pasadas de las que no se sabe si se hicieron (`sin-dato`). */
  sinDato: number;
  /** Las de esas semanas, de los días callados inclusive: dicen si el silencio es descanso del plan. */
  sesiones?: readonly SesionDeLosDatos[];
}): EstadoDeLosDatos {
  if (tramo === undefined) return { tipo: "al-dia" };
  if (!tramo) return sinDato > 0 ? { tipo: "ninguna" } : { tipo: "al-dia" };
  const domingo = sumarDias(lunes, 6);
  const fin = domingo < hoy ? domingo : hoy;
  const primera = tramo.primera.slice(0, 10);
  const ultima = tramo.ultima.slice(0, 10);
  const enSilencio = diasEntre(ultima, fin) - (fin === hoy ? 1 : 0);
  const callado = sinDato > 0 || (enSilencio >= DIAS_DE_SILENCIO && !descansoDelPlan(sesiones, ultima, fin));
  if (ultima < fin && callado) return { tipo: "callado", ultima };
  if (primera > lunes && (sinDato > 0 || primera > fin)) return { tipo: "antes", primera };
  return { tipo: "al-dia" };
}

const DISCIPLINAS: ReadonlyArray<{ clave: DisciplineCode; pmc: 1 | 2 | 3 }> = [
  { clave: "natacion", pmc: 1 },
  { clave: "ciclismo", pmc: 2 },
  { clave: "carrera", pmc: 3 },
];

export function resumenSemanal({
  lunes,
  hoy,
  porFecha,
  actividades,
  tramo,
  carga = null,
}: {
  lunes: string;
  hoy: string;
  /** Los días de la semana; con los de la anterior se sabe si un silencio que viene de ella es descanso del plan. */
  porFecha: ReadonlyMap<string, CalendarDay>;
  /** Las de la semana y las cuatro anteriores, sin casar. */
  actividades: readonly ActividadContada[];
  tramo: TramoConDatos | null | undefined;
  /** La carga hecha por día (`cargaDiaria`); `null` = no se ha leído. */
  carga?: ReadonlyMap<string, CargaDelDia> | null;
}): ResumenSemanal {
  const fechas = diasDeLaSemana(lunes);
  const domingo = fechas[6]!;
  // La carga va aparte: sin el PMC, estas cuentas no la necesitan.
  const r = resumenDeLaSemana(fechas, porFecha, hoy, { estado: "error" });
  const panel = semanaDelPanel(fechas, porFecha, hoy, { estado: "error" });
  const pasadas = fechas.filter((f) => f <= hoy);

  const sesiones = fechas.flatMap((f) => porFecha.get(f)?.assignments ?? []);
  const sueltas = pasadas.flatMap((f) => porFecha.get(f)?.loose_activities ?? []);

  /** La suma, o `null` si a alguna le falta. */
  const sumaCompleta = (valores: Array<number | null | undefined>): number | null =>
    valores.some((v) => !v || v <= 0) ? null : valores.reduce<number>((t, v) => t + v!, 0);

  const deportes: DeporteDeLaSemana[] = DISCIPLINAS.map(({ clave, pmc }) => {
    const v = r.volumen.deportes.find((d) => d.deporte === clave)!;
    const suyas = sesiones.filter((a) => a.discipline_code === clave);
    const m = r.distancia.deportes.find((d) => d.deporte === clave)!;
    return {
      clave,
      nombre: DISCIPLINE_META[clave].label,
      tiempo: { plan: v.plan, hecho: v.hecho },
      distancia: { plan: sumaCompleta(suyas.map((a) => a.planned?.distance_m)), hecho: m.hecho },
      carga: carga && {
        plan: sumaCompleta(suyas.map((a) => a.planned_tss)),
        hecho: pasadas.reduce((t, f) => t + (carga.get(f)?.[pmc] ?? 0), 0),
      },
    };
  });

  // Lo que no es de los tres: la fuerza y lo suelto sin deporte del plan.
  const planConDeporte = deportes.reduce((t, d) => t + d.tiempo.plan, 0);
  const deFuerza = [
    ...sesiones.filter((a) => !a.discipline_code && !a.primary_match?.discipline_code).map((a) => a.tipo === "Fuerza" || (a.strength?.length ?? 0) > 0),
    ...sueltas.filter((x) => !x.discipline_code).map((x) => esDeporteDeFuerza(x.sport_type)),
  ];
  deportes.push({
    clave: "otros",
    nombre: deFuerza.length === 0 || !deFuerza.includes(true) ? "Otros" : deFuerza.includes(false) ? "Fuerza y otros" : "Fuerza",
    tiempo: { plan: Math.max(0, r.volumen.plan - planConDeporte), hecho: r.volumen.hechoSinDeporte },
    distancia: null,
    carga: null,
  });

  // La fuerza no tiene carga: no le falta a nadie.
  const conCarga = sesiones.filter((a) => a.discipline_code);

  return {
    lunes,
    domingo,
    enCurso: lunes <= hoy && hoy <= domingo,
    conPlan: r.sesiones > 0,
    tiempo: { plan: r.volumen.plan, hecho: r.volumen.hecho ?? 0 },
    sinDuracion: sesiones.filter((a) => !a.planned?.duration_s).length,
    carga: carga && {
      plan: sumaCompleta(conCarga.map((a) => a.planned_tss)),
      hecho: deportes.reduce((t, d) => t + (d.carga?.hecho ?? 0), 0),
    },
    sesiones: {
      previstas: r.sesiones,
      hechas: r.hechas,
      porHacer: fechas
        .filter((f) => f >= hoy)
        .flatMap((f) => porFecha.get(f)?.assignments ?? [])
        .filter((a) => a.status === "planned" && !a.primary_match).length,
      marcadasSinDatos: sesiones.filter((a) => a.status === "completed" && !a.primary_match).length,
    },
    actividades: actividades.filter((a) => diaDe(a) >= lunes && diaDe(a) <= domingo && diaDe(a) <= hoy).length,
    deportes: deportes.filter((d) => d.tiempo.plan > 0 || d.tiempo.hecho > 0 || (d.distancia?.hecho ?? 0) > 0),
    dias: panel.dias.map((d) => ({ iso: d.iso, esHoy: d.esHoy, plan: d.plan.tiempo, hecho: d.hecho?.tiempo ?? null })),
    media: r.sesiones > 0 ? null : mediaDeLasAnteriores(actividades, lunes, hoy),
    datos: estadoDeLosDatos({
      lunes,
      hoy,
      tramo,
      sinDato: panel.cumplimiento["sin-dato"],
      sesiones: sesionesDeLosDias(porFecha.values()),
    }),
  };
}

/* ─────────────────────────────────────────────────────────  Las frases */

/** «1:10 h» sin que la unidad se quede sola en la línea de abajo. */
export const duracion = (segundos: number) => duracionAlMinuto(segundos).replace(" ", "\u00a0");

/** «previstas» si son horas, «previstos» si son minutos. */
const conGenero = (palabra: "previst" | "registrad", segundos: number) => `${palabra}${duracion(segundos).endsWith("h") ? "as" : "os"}`;
const cuantas = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;
const elDia = (iso: string, hoy: string) => {
  const t = tituloDelDia(iso, hoy);
  return t.charAt(0).toLowerCase() + t.slice(1);
};

/** Una diferencia se nombra si pasa de media hora y de un quinto de lo previsto. */
const MINIMO_DE_DIFERENCIA_S = 1800;
const MARGEN = 0.2;

/**
 * Las frases de la semana, tres como mucho:
 *  1. Lo hecho frente a lo previsto (tiempo y sesiones). Sin plan, lo hecho.
 *  2. En curso, las sesiones que quedan; en una semana acabada y con los datos
 *     al día, el deporte que más se separó de lo previsto (o que ninguno lo
 *     hizo en más de un 20 %). Sin plan y con los datos al día, la media de las
 *     semanas anteriores.
 *  3. Lo que puede faltar: hasta cuándo hay datos y qué cuenta por lo previsto.
 */
export function frasesDeLaSemana(r: ResumenSemanal, hoy: string): string[] {
  const frases: string[] = [];
  const { plan, hecho } = r.tiempo;
  const { previstas: n, hechas, porHacer, marcadasSinDatos } = r.sesiones;

  if (r.conPlan) {
    const loPrevisto = plan > 0 ? `${r.sinDuracion > 0 ? "al menos " : ""}${duracion(plan)} ${conGenero("previst", plan)}` : null;
    if (hecho > 0 || hechas > 0) {
      const pct = !r.enCurso && plan > 0 && r.sinDuracion === 0 ? ` (${Math.round((hecho / plan) * 100)} %)` : "";
      const sesiones = `${hechas} de ${cuantas(n, "sesión", "sesiones")} ${n === 1 ? "hecha" : "hechas"}`;
      frases.push(
        hecho > 0
          ? `${r.enCurso ? "Llevas" : "Quedaron"} ${conGenero("registrad", hecho)} ${duracion(hecho)}${loPrevisto ? ` de ${loPrevisto}${pct}` : ""}, con ${sesiones}.`
          : `${r.enCurso ? "Llevas" : "Quedaron"} ${sesiones}, sin tiempo registrado.`,
      );
    } else {
      const habia = `${loPrevisto ? `${loPrevisto} en ` : ""}${cuantas(n, "sesión", "sesiones")}`;
      frases.push(r.enCurso ? `Aún no hay nada registrado. La semana tiene ${habia}.` : `No nos consta nada hecho esta semana, que tenía ${habia}.`);
    }
    if (r.enCurso && (hecho > 0 || hechas > 0))
      frases.push(porHacer === 0 ? "No queda ninguna sesión por hacer." : `${porHacer === 1 ? "Queda" : "Quedan"} ${cuantas(porHacer, "sesión", "sesiones")} por hacer.`);
    if (!r.enCurso && r.datos.tipo === "al-dia" && hecho > 0) {
      const frase = fraseDeLosDeportes(r.deportes);
      if (frase) frases.push(frase);
    }
  } else {
    if (r.actividades > 0) frases.push(`${r.enCurso ? "Llevas" : "Quedaron"} ${conGenero("registrad", hecho)} ${duracion(hecho)} en ${cuantas(r.actividades, "actividad", "actividades")}.`);
    else frases.push(r.enCurso ? "Aún no hay actividades registradas esta semana." : "No nos consta ninguna actividad esta semana.");
    // Con datos que pueden faltar no se compara: la media ganaría siempre.
    const comparable = r.datos.tipo === "al-dia";
    if (comparable && r.media) {
      const cuales = r.media.semanas === 4 ? "las 4 semanas anteriores" : `las ${r.media.semanas} semanas anteriores con actividades`;
      frases.push(
        r.media.hastaElMismoDia
          ? `A estas alturas de la semana, la media de ${cuales} era de ${duracion(r.media.segundos)}.`
          : `La media de ${cuales} es de ${duracion(r.media.segundos)}.`,
      );
    } else if (comparable) {
      frases.push("Todavía no hay semanas anteriores suficientes para comparar.");
    }
  }

  const { datos } = r;
  if (datos.tipo === "callado") frases.push(`No nos ha llegado ninguna actividad desde el ${elDia(datos.ultima, hoy)}: si has entrenado después, aquí falta.`);
  else if (datos.tipo === "antes") frases.push(`Tu primera actividad en Nexo es del ${elDia(datos.primera, hoy)}: lo de antes no nos consta.`);
  else if (datos.tipo === "ninguna") frases.push("No nos consta ninguna actividad reciente, así que puede que falten datos.");
  if (marcadasSinDatos > 0)
    frases.push(
      marcadasSinDatos === 1
        ? "1 sesión está marcada como hecha sin datos del reloj y cuenta con el tiempo previsto."
        : `${marcadasSinDatos} sesiones están marcadas como hechas sin datos del reloj y cuentan con el tiempo previsto.`,
    );
  return frases.slice(0, 3);
}

function fraseDeLosDeportes(deportes: readonly DeporteDeLaSemana[]): string | null {
  const conPlan = deportes.filter((d) => d.tiempo.plan > 0);
  // Con un solo deporte lo dice ya la primera frase.
  if (conPlan.length < 2) return null;
  const separacion = (d: DeporteDeLaSemana) => Math.abs(d.tiempo.hecho - d.tiempo.plan);
  if (conPlan.every((d) => separacion(d) <= d.tiempo.plan * MARGEN)) return "Ningún deporte se separó más de un 20 % de lo previsto.";
  const mayor = conPlan.reduce((a, b) => (separacion(b) > separacion(a) ? b : a));
  if (separacion(mayor) < MINIMO_DE_DIFERENCIA_S || separacion(mayor) <= mayor.tiempo.plan * MARGEN) return null;
  return `La mayor diferencia está en ${mayor.nombre.toLowerCase()}: ${mayor.tiempo.hecho > 0 ? duracion(mayor.tiempo.hecho) : "nada registrado"} de ${duracion(mayor.tiempo.plan)} ${conGenero("previst", mayor.tiempo.plan)}.`;
}
