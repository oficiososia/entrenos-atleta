/**
 * semana-del-calendario.ts — LO QUE DICE la columna «Semana» del calendario
 * del atleta, el mismo formato que el calendario del atleta en entrenos-online
 * (`components/periodization/resumen-de-la-semana.tsx`, «como TrainingPeaks»):
 * arriba su CTL · ATL · TSB; debajo, por filas, PLANIFICADO / HECHO con la
 * barra de lo cumplido —duración total, TSS, y de cada deporte su duración y
 * su distancia—.
 *
 * No es un espejo de aquel fichero: allí lo planificado sale de la cuenta
 * única del entrenador (`volumenesDelPlan`) y la forma del mapa de temporada,
 * que esta app no tiene. Aquí todo sale de lo que el calendario ya lee:
 *   · lo planificado: `CalendarAssignment.planned` (la estructura del entreno)
 *     y `planned_tss` (`estimatePlannedTss`);
 *   · lo hecho: la actividad emparejada de cada entreno + las sueltas del día,
 *     cada una en SU deporte; el TSS hecho, el del PMC de ese día;
 *   · la forma: el punto del PMC en el domingo de la semana —real o, si la
 *     semana no ha acabado, la previsión—. No se recalcula nada.
 *
 * SIN DATO NO ES CERO: una suma sin ningún sumando con dato dice «—»; con
 * solo algunos, «≥» delante. Una semana que aún no ha empezado no tiene hecho
 * (ni barra). Si pueden faltar actividades, la forma del domingo no se dice: ni
 * medida ni prevista, saldría de un ancla sin esos días. Si el PMC no se pudo leer, el TSS hecho y la forma dicen «—».
 *
 * PURO. Lo pintan `components/calendario/vista-semana.tsx` y la agenda; lo prueba
 * `semana-del-calendario.test.ts`.
 */

import { duracionAlMinuto } from "@/lib/duracion";
import { formatNumber } from "@/lib/format";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import type { CalendarComplianceKind, CalendarDay } from "./calendar";
import { cumplimientoDelPorcentaje } from "./cumplimiento";

/** Un día del PMC: el TSS hecho ese día y la forma al acabarlo. */
export interface PuntoDeForma {
  tss: number;
  ctl: number;
  atl: number;
  tsb: number;
}

/**
 * El PMC (real + previsión, `getPmcForecastForAthlete`) como lectura por día.
 * Un PMC que falló y no trae nada real es `error`, nunca un PMC vacío.
 */
export function lecturaDeFormaDelPmc(pmc: {
  estado: string;
  historical: ReadonlyArray<{ date: string } & PuntoDeForma>;
  forecast: ReadonlyArray<{ date: string } & PuntoDeForma>;
}): LecturaDeForma {
  if (pmc.estado === "error" && pmc.historical.length === 0) return { estado: "error" };
  const porDia = new Map<string, PuntoDeForma>();
  for (const p of [...pmc.historical, ...pmc.forecast]) porDia.set(p.date, p);
  return { estado: "ok", porDia };
}

/** El PMC de las fechas que se ven (real hasta hoy + previsión), o su fallo. */
export type LecturaDeForma =
  | {
      estado: "ok";
      porDia: ReadonlyMap<string, PuntoDeForma>;
      /** El último día con datos, si después puede faltar algo (`datos-de-la-forma.ts`): de ahí en adelante no hay forma. */
      hasta?: string | null;
    }
  | { estado: "error" };

export interface FormaDeLaSemana {
  ctl: number;
  atl: number;
  tsb: number;
  /** La semana no ha acabado (o es futura): es previsión, no medida. */
  prevista: boolean;
}

export type DeporteDelResumen = "total" | DisciplineCode;

export interface FilaDelResumen {
  /** Única en la semana: `natacion-duracion`. */
  clave: string;
  deporte: DeporteDelResumen;
  medida: "duracion" | "tss" | "distancia";
  /** Lo planificado en texto; `null` = no hay plan de eso. */
  plan: string | null;
  /** Lo hecho en texto; `null` = no aplica (semana futura). */
  hecho: string | null;
  /** «m» / «km» detrás de las cifras, si las lleva. */
  unidad: string | null;
  /** Hecho ÷ planificado (sin tope: 1,2 = 120 %); `null` = no hay con qué. */
  fraccion: number | null;
}

export interface ResumenDeLaSemana {
  /** Número de semana ISO (la del lunes). */
  numero: number;
  /** Entrenos prescritos en la semana. */
  sesiones: number;
  /** De ellos, los que tienen actividad emparejada o están marcados como hechos. */
  hechas: number;
  forma: FormaDeLaSemana | null;
  filas: FilaDelResumen[];
  /** Las mismas sumas de duración que las filas, EN SEGUNDOS: las que dibuja la barra apilada. */
  volumen: VolumenDeLaSemana;
  /**
   * La distancia de los tres deportes sumada, EN METROS, y el TSS: las mismas
   * sumas que las filas, sin pasar a texto (las barras por día del panel de
   * «Hoy»). `hecho` es `null` en una semana que aún no ha empezado; el TSS
   * hecho, también si el PMC no se pudo leer.
   */
  distancia: {
    plan: number;
    hecho: number | null;
    /** Por deporte, en el mismo orden que `volumen.deportes`. */
    deportes: Array<{ deporte: DisciplineCode; plan: number; hecho: number }>;
  };
  tss: { plan: number; hecho: number | null };
}

/**
 * La duración de la semana en números, para dibujarla (la barra apilada de la
 * vista Semana del calendario). Son las MISMAS sumas que dan las filas
 * «duración» del resumen —no una segunda cuenta—: solo que sin pasar a texto.
 */
export interface VolumenDeLaSemana {
  /** Segundos planificados en la semana (lo que tiene dato). */
  plan: number;
  /** Segundos hechos hasta hoy; `null` en una semana que aún no ha empezado. */
  hecho: number | null;
  /** Por deporte, en el orden de siempre (natación, ciclismo, carrera). */
  deportes: Array<{ deporte: DisciplineCode; plan: number; hecho: number }>;
  /** Lo hecho que no tiene deporte conocido (una actividad suelta sin disciplina). */
  hechoSinDeporte: number;
}

interface Suma {
  valor: number;
  conDato: number;
  sinDato: number;
}

const DEPORTES: DisciplineCode[] = ["natacion", "ciclismo", "carrera"];

function suma(): Suma {
  return { valor: 0, conDato: 0, sinDato: 0 };
}

function anadir(s: Suma, v: number | null | undefined): void {
  if (v != null && Number.isFinite(v) && v > 0) {
    s.valor += v;
    s.conDato += 1;
  } else {
    s.sinDato += 1;
  }
}

/** Para medidas OPCIONALES (la distancia de un entreno por tiempo): sin dato no es hueco. */
function anadirSiHay(s: Suma, v: number | null | undefined): void {
  if (v != null && Number.isFinite(v) && v > 0) anadir(s, v);
}

function vacia(s: Suma): boolean {
  return s.conDato === 0 && s.sinDato === 0;
}

/** «—» sin ningún dato; «≥» delante si a la suma le falta alguno. */
function textoDeSuma(s: Suma, formato: (v: number) => string): string {
  if (s.conDato === 0) return "—";
  return `${s.sinDato > 0 ? "≥" : ""}${formato(s.valor)}`;
}

/** Segundos → «h:mm» (como la columna del entrenador: «9:27»). */
export function horasMinutos(segundos: number): string {
  const min = Math.round(segundos / 60);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
}

const metros = (v: number) => formatNumber(Math.round(v));
const entero = (v: number) => formatNumber(Math.round(v));
function km(m: number): string {
  const k = m / 1000;
  return formatNumber(k, k >= 100 || Number.isInteger(k) ? 0 : 1);
}

/** Número de semana ISO 8601 del día `iso` (`AAAA-MM-DD`). */
export function semanaIso(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = (dt.getUTCDay() + 6) % 7; // lunes = 0
  dt.setUTCDate(dt.getUTCDate() - dow + 3); // el jueves de esa semana
  const enero1 = Date.UTC(dt.getUTCFullYear(), 0, 1);
  return 1 + Math.floor((dt.getTime() - enero1) / 86_400_000 / 7);
}

interface Columna {
  segundos: Suma;
  metros: Suma;
}

function columnas(): Record<DisciplineCode, Columna> {
  return {
    natacion: { segundos: suma(), metros: suma() },
    ciclismo: { segundos: suma(), metros: suma() },
    carrera: { segundos: suma(), metros: suma() },
  };
}

/**
 * El resumen de la semana de `dias` (sus siete fechas, de lunes a domingo).
 * `hoy` decide qué cuenta como hecho: los días posteriores no aportan.
 */
export function resumenDeLaSemana(
  dias: readonly string[],
  porFecha: ReadonlyMap<string, CalendarDay>,
  hoy: string,
  forma: LecturaDeForma,
): ResumenDeLaSemana {
  const lunes = dias[0];
  const domingo = dias[dias.length - 1];
  const futura = lunes > hoy;

  const planTotal = suma();
  const planTss = suma();
  const plan = columnas();
  const hechoTotal = suma();
  const hecho = columnas();
  let sesiones = 0;
  let hechas = 0;

  for (const fecha of dias) {
    const dia = porFecha.get(fecha);
    if (!dia) continue;
    const cuentaHecho = fecha <= hoy;

    for (const a of dia.assignments) {
      sesiones += 1;
      if (a.primary_match || a.status === "completed") hechas += 1;
      anadir(planTotal, a.planned?.duration_s);
      anadir(planTss, a.planned_tss);
      if (a.discipline_code) {
        const c = plan[a.discipline_code];
        anadir(c.segundos, a.planned?.duration_s);
        anadirSiHay(c.metros, a.planned?.distance_m);
      }
      const m = a.primary_match;
      if (!m && a.status === "completed" && cuentaHecho) {
        // Marcada como hecha sin datos del reloj: cuenta lo planificado (QA 8-nov, N-01).
        // Antes sumaba 0 y la semana decía «0 %» con la sesión hecha, mientras Grupo
        // decía «50 min» de la misma sesión. Es la cifra del plan, no una medida.
        anadir(hechoTotal, a.planned?.duration_s);
        if (a.discipline_code) {
          anadir(hecho[a.discipline_code].segundos, a.planned?.duration_s);
          anadirSiHay(hecho[a.discipline_code].metros, a.planned?.distance_m);
        }
      }
      if (m && cuentaHecho) {
        anadir(hechoTotal, m.moving_time_s);
        const d = m.discipline_code ?? a.discipline_code;
        if (d) {
          anadir(hecho[d].segundos, m.moving_time_s);
          anadirSiHay(hecho[d].metros, m.distance_m);
        }
      }
    }
    if (!cuentaHecho) continue;
    for (const act of dia.loose_activities) {
      anadir(hechoTotal, act.moving_time_s);
      if (act.discipline_code) {
        anadir(hecho[act.discipline_code].segundos, act.moving_time_s);
        anadirSiHay(hecho[act.discipline_code].metros, act.distance_m);
      }
    }
  }

  // El TSS hecho es el del PMC, día a día: la misma cifra que la gráfica de carga.
  let tssHecho: number | null = null;
  if (!futura && forma.estado === "ok") {
    let t = 0;
    let completo = true;
    for (const fecha of dias) {
      if (fecha > hoy) break;
      const p = forma.porDia.get(fecha);
      if (!p) {
        completo = false;
        break;
      }
      t += p.tss;
    }
    tssHecho = completo ? t : null;
  }

  const filas: FilaDelResumen[] = [];
  const fila = (
    deporte: DeporteDelResumen,
    medida: FilaDelResumen["medida"],
    p: Suma,
    h: Suma,
    formato: (v: number) => string,
    unidad: string | null,
    siempre = false,
  ) => {
    if (!siempre && p.conDato === 0 && h.conDato === 0) return;
    filas.push({
      clave: `${deporte}-${medida}`,
      deporte,
      medida,
      plan: vacia(p) ? (siempre ? formato(0) : null) : textoDeSuma(p, formato),
      hecho: futura ? null : h.conDato === 0 ? formato(0) : textoDeSuma(h, formato),
      unidad,
      fraccion: !futura && p.valor > 0 ? h.valor / p.valor : null,
    });
  };

  fila("total", "duracion", planTotal, hechoTotal, horasMinutos, null, true);
  filas.push({
    clave: "total-tss",
    deporte: "total",
    medida: "tss",
    plan: vacia(planTss) ? null : textoDeSuma(planTss, entero),
    hecho: futura ? null : tssHecho == null ? "—" : entero(tssHecho),
    unidad: null,
    fraccion: !futura && tssHecho != null && planTss.valor > 0 ? tssHecho / planTss.valor : null,
  });
  for (const d of DEPORTES) {
    fila(d, "duracion", plan[d].segundos, hecho[d].segundos, horasMinutos, null);
    if (d === "natacion") fila(d, "distancia", plan[d].metros, hecho[d].metros, metros, "m");
    else fila(d, "distancia", plan[d].metros, hecho[d].metros, km, "km");
  }

  let laForma: FormaDeLaSemana | null = null;
  if (forma.estado === "ok" && !(forma.hasta && domingo > forma.hasta)) {
    const p = forma.porDia.get(domingo);
    if (p) laForma = { ctl: p.ctl, atl: p.atl, tsb: p.tsb, prevista: domingo >= hoy };
  }

  const deportes = DEPORTES.map((d) => ({
    deporte: d,
    plan: plan[d].segundos.valor,
    hecho: futura ? 0 : hecho[d].segundos.valor,
  }));
  const hechoConDeporte = deportes.reduce((t, d) => t + d.hecho, 0);
  const volumen: VolumenDeLaSemana = {
    plan: planTotal.valor,
    hecho: futura ? null : hechoTotal.valor,
    deportes,
    hechoSinDeporte: futura ? 0 : Math.max(0, hechoTotal.valor - hechoConDeporte),
  };

  const metrosDe = (c: Record<DisciplineCode, Columna>) =>
    DEPORTES.reduce((t, d) => t + c[d].metros.valor, 0);

  return {
    numero: semanaIso(lunes),
    sesiones,
    hechas,
    forma: laForma,
    filas,
    volumen,
    distancia: {
      plan: metrosDe(plan),
      hecho: futura ? null : metrosDe(hecho),
      deportes: DEPORTES.map((d) => ({ deporte: d, plan: plan[d].metros.valor, hecho: futura ? 0 : hecho[d].metros.valor })),
    },
    tss: { plan: planTss.valor, hecho: futura ? null : tssHecho },
  };
}

/** Lo cumplido de UN deporte en una semana ya hecha (la tarjeta «La semana pasada»). */
export interface CumplidoDelDeporte {
  deporte: DisciplineCode;
  /** Lo hecho en texto, con su unidad: «2020 m», «42,8 km» o «1:05 h». */
  hecho: string;
  /** Hecho ÷ planificado en %, redondeado; `null` = no había plan de ese deporte. */
  pct: number | null;
  /** Con la vara de cada entreno (`cumplimientoDelPorcentaje`); nada hecho es «No realizado». */
  estado: CalendarComplianceKind;
}

/**
 * Lo cumplido de cada deporte de la semana, sacado de las MISMAS filas del
 * resumen (no se vuelve a sumar). Como en cada entreno, se mide por distancia
 * si había distancia puesta y, si no, por duración. Fuera los deportes sin
 * plan ni nada hecho, y todos si la semana aún no ha empezado.
 */
export function cumplidoPorDeporte(r: ResumenDeLaSemana): CumplidoDelDeporte[] {
  const out: CumplidoDelDeporte[] = [];
  for (const d of DEPORTES) {
    const dur = r.filas.find((f) => f.clave === `${d}-duracion`);
    const dist = r.filas.find((f) => f.clave === `${d}-distancia`);
    const vol = r.volumen.deportes.find((v) => v.deporte === d);
    if (!dur || !vol || dur.hecho == null) continue;
    // La medida: la distancia si estaba puesta (tiene fracción), si no la duración.
    const medida = dist?.fraccion != null ? dist : dur;
    const hecho =
      dist?.hecho && dist.hecho !== "0" && dist.hecho !== "—"
        ? `${dist.hecho} ${dist.unidad}`
        : `${dur.hecho.startsWith("≥") ? "≥" : ""}${duracionAlMinuto(vol.hecho)}`;
    if (medida.fraccion == null) {
      if (vol.hecho > 0) out.push({ deporte: d, hecho, pct: null, estado: "unplanned" });
      continue;
    }
    const pct = Math.round(medida.fraccion * 100);
    out.push({
      deporte: d,
      hecho,
      pct,
      estado: medida.fraccion === 0 ? "missed" : cumplimientoDelPorcentaje(medida.fraccion * 100),
    });
  }
  return out;
}
