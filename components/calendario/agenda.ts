/**
 * agenda.ts — de un día del calendario (`CalendarDay`) a lo que pinta la
 * agenda del mes (dirección A del mockup del 23-dic-2026): los PUNTOS de su
 * casilla y las SESIONES de la lista del día. PURO. Lo llama el servidor
 * (`app/(app)/calendario/page.tsx`) y el cliente recibe el resultado ya
 * escrito, sin la estructura de los entrenos (que pesa y no le hace falta).
 *
 * ── LA GRAMÁTICA DE LOS PUNTOS (la del mockup, como TrainingPeaks) ─────────
 * Los estados se distinguen por la FORMA, no solo por el color, para que se
 * lean con daltonismo y en pequeño:
 *
 *   lleno, del color del deporte   hecho (emparejado o marcado)
 *   aro                            planificado, por hacer
 *   cuadrado lleno                 hecho sin plan (actividad suelta)
 *   aro apagado y tachado          no realizado
 *   «●-●»                          encadenado bici → carrera: UNA sesión
 *   bandera (y aro en el número)   carrera
 *   «+»                            caben tres (dos si hay carrera); hay más
 *
 * El encadenado se deduce como en el detalle del día (`tramosDeTransicion`):
 * una bici seguida, en el orden del día, de una carrera.
 */
import type {
  CalendarActivity,
  CalendarAssignment,
  CalendarComplianceKind,
  CalendarDay,
} from "@/lib/athlete/calendar";
import { esDeporteDeFuerza } from "@/lib/actividades/discipline";
import { noConstaQueLaHiciera } from "@/lib/actividades/sin-hacer";
import { formatosParaElReloj } from "@/lib/descargar-al-reloj/disponible";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import type { IconoDelTiempo } from "@/lib/meteo/tiempo-de-la-sesion";

import { DIA_LARGO, MONTH_NAMES } from "./labels";
import { comparar, volumen, type Comparada } from "./medidas";

export type Marca = "hecho" | "plan" | "sin-plan" | "no-hecho";
export type Deporte = DisciplineCode | "fuerza" | "otro";

export type PuntoDelDia =
  | { clave: string; tipo: "uno"; deporte: Deporte; marca: Marca }
  | { clave: string; tipo: "encadenado"; marca: Marca };

export type TonoDelEstado = "ok" | "parcial" | "fuera" | "mal" | "pendiente" | "sin-plan" | "neutro";

export interface SesionDeLaAgenda {
  clave: string;
  /** El id del entreno que viaja al detalle (`Compartido`); `null` en lo suelto. */
  compartido: string | null;
  tipo: "entreno" | "suelta" | "encadenado";
  deporte: Deporte;
  titulo: string;
  /** En el encadenado, «Ciclismo → Carrera»; en lo demás, `null`. */
  antetitulo: string | null;
  /** Lo hecho frente a lo puesto, medida a medida (`comparar`). */
  medidas: Comparada[];
  estado: { tono: TonoDelEstado; texto: string };
  /** Icono hueco: lo que aún no se ha hecho (o no se hizo). */
  hueco: boolean;
  /**
   * No consta que la hiciera (`lib/actividades/sin-hacer.ts`): su fila abre la
   * sesión sin hacer y no la ficha de la sesión. Un encadenado no: sus dos
   * tramos se ven juntos en su ficha.
   */
  sinHacer: boolean;
}

export interface CarreraDelDia {
  nombre: string;
  prioridad: "A" | "B" | "C";
  /** La segunda línea de su fila: distancia y lugar («10K · Logroño»), o `null`. */
  detalle?: string | null;
}

export interface DiaDeLaAgenda {
  fecha: string;
  puntos: PuntoDelDia[];
  /** Hay más sesiones que puntos. */
  mas: boolean;
  carreras: CarreraDelDia[];
  sesiones: SesionDeLaAgenda[];
  /** Nombre accesible de la casilla: la fecha y lo que hay. */
  etiqueta: string;
  /**
   * Hoy o más adelante queda un entreno con pasos que el reloj puede seguir
   * (`formatosParaElReloj`): la lista del día ofrece «Descargar para mi reloj»,
   * que lleva al detalle, donde están el .FIT y el .ZWO.
   */
  reloj: boolean;
}

/** El tiempo de un día para la cabecera de su lista, ya redondeado (de `ResumenDelDia`). */
export interface TiempoDeLaAgenda {
  icono: IconoDelTiempo | null;
  max: number;
  min: number;
  /** Km/h ya escritos (`vientoCorto`), o `null` si no hay dato. */
  viento: string | null;
  lluvia: number | null;
  llueve: boolean;
  /** Cómo lo dice el lector de pantalla (`etiquetaDelResumen`). */
  dicho: string;
}

export const NOMBRE_DEL_DEPORTE: Record<Deporte, string> = {
  natacion: "Natación",
  ciclismo: "Ciclismo",
  carrera: "Carrera",
  fuerza: "Fuerza",
  otro: "Actividad",
};

function deporteDelEntreno(a: CalendarAssignment): Deporte {
  if (a.discipline_code) return a.discipline_code;
  return (a.strength?.length ?? 0) > 0 ? "fuerza" : "otro";
}

function deporteDeLaActividad(act: CalendarActivity): Deporte {
  if (act.discipline_code) return act.discipline_code;
  return esDeporteDeFuerza(act.sport_type) ? "fuerza" : "otro";
}

/** La forma del punto de un entreno del plan. */
export function marcaDelEntreno(c: CalendarComplianceKind): Marca {
  if (c === "pending") return "plan";
  if (c === "missed") return "no-hecho";
  return "hecho";
}

const HECHOS: ReadonlySet<CalendarComplianceKind> = new Set(["ok", "hecho", "partial", "off", "sin-dato"]);

function estadoDelEntreno(c: CalendarComplianceKind, fecha: string, hoy: string): SesionDeLaAgenda["estado"] {
  switch (c) {
    case "ok":
      return { tono: "ok", texto: "Cumplido" };
    case "hecho":
      return { tono: "ok", texto: "Hecho" };
    case "partial":
      return { tono: "parcial", texto: "Parcial" };
    case "off":
      return { tono: "fuera", texto: "Fuera de rango" };
    case "missed":
      return { tono: "mal", texto: "No realizado" };
    case "sin-dato":
      return { tono: "neutro", texto: "Sin datos" };
    case "unplanned":
      return { tono: "sin-plan", texto: "Sin plan" };
    case "pending":
    default:
      return { tono: "pendiente", texto: fecha === hoy ? "Hoy" : "Pendiente" };
  }
}

/** El encadenado entero: cumplido si lo están los dos tramos; no realizado si no se hizo ninguno. */
function marcaDelEncadenado(a: CalendarAssignment, b: CalendarAssignment): Marca {
  const ma = marcaDelEntreno(a.compliance);
  const mb = marcaDelEntreno(b.compliance);
  if (ma === mb) return ma;
  if (ma === "plan" || mb === "plan") return ma === "hecho" || mb === "hecho" ? "hecho" : "plan";
  return "hecho";
}

function estadoDelEncadenado(
  a: CalendarAssignment,
  b: CalendarAssignment,
  fecha: string,
  hoy: string,
): SesionDeLaAgenda["estado"] {
  const ka = a.compliance;
  const kb = b.compliance;
  if (ka === kb) return estadoDelEntreno(ka, fecha, hoy);
  const okA = ka === "ok" || ka === "hecho";
  const okB = kb === "ok" || kb === "hecho";
  if (okA && okB) return { tono: "ok", texto: "Cumplido" };
  if (ka === "pending" && kb === "pending") return estadoDelEntreno("pending", fecha, hoy);
  if (!HECHOS.has(ka) && !HECHOS.has(kb) && (ka === "missed" || kb === "missed") && ka !== "pending" && kb !== "pending") {
    return { tono: "mal", texto: "No realizado" };
  }
  return { tono: "parcial", texto: "Parcial" };
}

/**
 * Los entrenos del día en su orden (la hora prevista y, si no, el orden de
 * llegada), con cada bici seguida de una carrera fundida en un encadenado.
 */
type Pieza = { tipo: "uno"; a: CalendarAssignment } | { tipo: "encadenado"; bici: CalendarAssignment; carrera: CalendarAssignment };

export function piezasDelDia(entrenos: readonly CalendarAssignment[]): Pieza[] {
  const ordenados = entrenos
    .map((a, i) => ({ a, i }))
    .sort((x, y) => {
      const tx = x.a.scheduled_time;
      const ty = y.a.scheduled_time;
      if (tx && ty && tx !== ty) return tx < ty ? -1 : 1;
      return x.i - y.i;
    })
    .map(({ a }) => a);
  const out: Pieza[] = [];
  for (let i = 0; i < ordenados.length; i++) {
    const a = ordenados[i];
    // La carrera que sigue a la bici, saltándose lo que no es de resistencia
    // (una fuerza entre medias no rompe el encadenado, como en el detalle).
    if (a.discipline_code === "ciclismo") {
      let j = i + 1;
      while (j < ordenados.length && ordenados[j].discipline_code == null) j++;
      const b = ordenados[j];
      if (b && b.discipline_code === "carrera") {
        out.push({ tipo: "encadenado", bici: a, carrera: b });
        for (let k = i + 1; k < j; k++) out.push({ tipo: "uno", a: ordenados[k] });
        i = j;
        continue;
      }
    }
    out.push({ tipo: "uno", a });
  }
  return out;
}

function sesionDeEntreno(a: CalendarAssignment, fecha: string, hoy: string): SesionDeLaAgenda {
  const m = a.primary_match;
  const marca = marcaDelEntreno(a.compliance);
  return {
    clave: a.id,
    compartido: a.id,
    tipo: "entreno",
    deporte: deporteDelEntreno(a),
    titulo: tituloConTipo(a.title, a.tipo),
    antetitulo: null,
    medidas: comparar(
      { segundos: a.planned?.duration_s, metros: a.planned?.distance_m, disciplina: a.discipline_code },
      m ? { segundos: m.moving_time_s, metros: m.distance_m, disciplina: m.discipline_code ?? a.discipline_code } : null,
    ),
    estado: estadoDelEntreno(a.compliance, fecha, hoy),
    hueco: marca !== "hecho",
    sinHacer: noConstaQueLaHiciera({ status: a.status, cumplimiento: a.compliance }),
  };
}

function sesionDeEncadenado(
  bici: CalendarAssignment,
  carrera: CalendarAssignment,
  fecha: string,
  hoy: string,
): SesionDeLaAgenda {
  const plan = (bici.planned?.duration_s ?? 0) + (carrera.planned?.duration_s ?? 0);
  const hechos = [bici.primary_match, carrera.primary_match];
  const hecho = hechos.some(Boolean) ? hechos.reduce((s, x) => s + (x?.moving_time_s ?? 0), 0) : null;
  const marca = marcaDelEncadenado(bici, carrera);
  return {
    clave: `${bici.id}+${carrera.id}`,
    // Viaja la bici, que es la primera tarjeta del encadenado en el detalle.
    compartido: bici.id,
    tipo: "encadenado",
    deporte: "ciclismo",
    titulo: "Encadenado",
    antetitulo: "Ciclismo → Carrera",
    medidas: comparar(
      { segundos: plan || null, disciplina: null },
      hecho != null ? { segundos: hecho || null, disciplina: null } : null,
    ),
    estado: estadoDelEncadenado(bici, carrera, fecha, hoy),
    hueco: marca !== "hecho",
    sinHacer: false,
  };
}

function sesionSuelta(act: CalendarActivity): SesionDeLaAgenda {
  const deporte = deporteDeLaActividad(act);
  const v = volumen(act.moving_time_s, act.distance_m, act.discipline_code);
  return {
    clave: `s${act.id}`,
    compartido: null,
    tipo: "suelta",
    deporte,
    titulo: act.name?.trim() || NOMBRE_DEL_DEPORTE[deporte],
    antetitulo: null,
    medidas: v ? [{ hecho: v, plan: null }] : [],
    estado: { tono: "sin-plan", texto: "Sin plan" },
    hueco: false,
    sinHacer: false,
  };
}

function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

/** «Miércoles 23 de diciembre, hoy: 2 sesiones, 1 hecha, 1 pendiente». */
export function etiquetaDeLaCasilla(
  fecha: string,
  hoy: string,
  sesiones: readonly SesionDeLaAgenda[],
  carreras: readonly CarreraDelDia[],
): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  const cabeza = `${DIA_LARGO[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} de ${MONTH_NAMES[d.getUTCMonth()]}${fecha === hoy ? ", hoy" : ""}`;
  const partes: string[] = carreras.map((c) => `carrera ${c.prioridad}: ${c.nombre}`);
  if (sesiones.length === 0 && carreras.length === 0) partes.push("sin entrenos");
  if (sesiones.length > 0) {
    partes.push(plural(sesiones.length, "sesión", "sesiones"));
    const cuenta = (t: TonoDelEstado[]) => sesiones.filter((s) => s.tipo !== "suelta" && t.includes(s.estado.tono)).length;
    const hechas = cuenta(["ok", "parcial", "fuera", "neutro"]);
    const pendientes = cuenta(["pendiente"]);
    const perdidas = cuenta(["mal"]);
    const sueltas = sesiones.filter((s) => s.tipo === "suelta").length;
    if (hechas) partes.push(plural(hechas, "hecha", "hechas"));
    if (pendientes) partes.push(plural(pendientes, "pendiente", "pendientes"));
    if (sueltas) partes.push(`${sueltas} sin plan`);
    if (perdidas) partes.push(plural(perdidas, "no realizada", "no realizadas"));
  }
  return `${cabeza}: ${partes.join(", ")}`;
}

export function diaDeLaAgenda(
  fecha: string,
  day: CalendarDay | undefined,
  hoy: string,
  carreras: readonly CarreraDelDia[] = [],
): DiaDeLaAgenda {
  const piezas = piezasDelDia(day?.assignments ?? []);
  const sueltas = day?.loose_activities ?? [];
  const sesiones: SesionDeLaAgenda[] = [
    ...piezas.map((p) =>
      p.tipo === "uno" ? sesionDeEntreno(p.a, fecha, hoy) : sesionDeEncadenado(p.bici, p.carrera, fecha, hoy),
    ),
    ...sueltas.map(sesionSuelta),
  ];
  const todos: PuntoDelDia[] = [
    ...piezas.map<PuntoDelDia>((p) =>
      p.tipo === "uno"
        ? { clave: p.a.id, tipo: "uno", deporte: deporteDelEntreno(p.a), marca: marcaDelEntreno(p.a.compliance) }
        : { clave: `${p.bici.id}+${p.carrera.id}`, tipo: "encadenado", marca: marcaDelEncadenado(p.bici, p.carrera) },
    ),
    ...sueltas.map<PuntoDelDia>((s) => ({ clave: `s${s.id}`, tipo: "uno", deporte: deporteDeLaActividad(s), marca: "sin-plan" })),
  ];
  const cupo = carreras.length > 0 ? 2 : 3;
  return {
    fecha,
    puntos: todos.slice(0, cupo),
    mas: todos.length > cupo,
    carreras: [...carreras],
    sesiones,
    etiqueta: etiquetaDeLaCasilla(fecha, hoy, sesiones, carreras),
    reloj:
      fecha >= hoy &&
      (day?.assignments ?? []).some(
        (a) =>
          a.status === "planned" &&
          formatosParaElReloj({
            discipline_code: a.discipline_code,
            structure: a.structure,
            strength: a.strength ?? [],
          }).ok,
      ),
  };
}

/**
 * Lo que dice un día sin nada (23-dic-2026): hoy aún se puede entrenar, así
 * que no va en pasado; un día que ya pasó, sí; uno que viene, «aún».
 * `subir`: hoy, el mismo «subir actividad» del «+» de la cabecera.
 */
export function textoDelDiaVacio(fecha: string, hoy: string): { titulo: string; texto: string; subir: boolean } {
  if (fecha === hoy) return { titulo: "Sin plan para hoy", texto: "Si entrenas por tu cuenta, súbelo y contará.", subir: true };
  if (fecha > hoy) return { titulo: "Aún sin plan", texto: "Tu entrenador aún no ha puesto nada este día.", subir: false };
  return { titulo: "Sin entrenos", texto: "No hubo plan ni actividad.", subir: false };
}
