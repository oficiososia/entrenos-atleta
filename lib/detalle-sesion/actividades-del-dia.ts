/**
 * actividades-del-dia.ts — LO QUE EL ATLETA HIZO POR SU CUENTA un día, listo
 * para pintarse en la ficha del día (`/calendario/dia/FECHA`). PURO.
 *
 * El caso real (25-dic-2026): hay atletas cuyos días no tienen plan y sí una,
 * dos o tres actividades. Ese día no es un descanso con restos debajo: las
 * actividades son el asunto. De aquí salen la fila de cada una (nombre, hora
 * del reloj y tres cifras como mucho, las de su disciplina), el titular del
 * día, que dice lo que se hizo, y los totales cuando hay varias.
 *
 * Reglas que no se rompen:
 *  · Lo que no tiene dato no sale: ni «—» ni ceros inventados.
 *  · La duración es la de toda la app (`cifraDeDuracion`: «55 min», «1:52 h»).
 *  · La hora es la del reloj del atleta (`formatTimeShort`), igual en el
 *    servidor y en el navegador.
 */
import { esDeporteDeFuerza, sportLabel, sportToDiscipline } from "@/lib/actividades/discipline";
import { formatDistance, formatHR, formatPace, formatPower, formatSpeed, formatSwimPace, formatTimeShort } from "@/lib/actividades/format";
import { esIdIntervals } from "@/lib/actividades/fusion";
import { cifraDeDuracion } from "@/lib/workouts/cifras-de-la-sesion";
import type { DisciplineCode } from "@/lib/workouts/stringify";

import { hrefDeLaActividad } from "./enlace";

/** Lo que hace falta de una actividad: sale tal cual de `ActivityForCard`. */
export interface ActividadDelDia {
  id: string;
  name: string | null;
  sport_type: string | null;
  start_date_local: string;
  distance_m: number | null;
  moving_time_s: number | null;
  average_speed_ms: number | null;
  average_heartrate: number | null;
  average_watts: number | null;
  has_heartrate: boolean | null;
  /** Tiene día pero no hora (solo TrainingPeaks). */
  sin_hora?: boolean;
  matched_assignment_id?: string | null;
  manual_pair?: boolean | null;
}

/** Una cifra de la fila: «5:12» y «/km», y qué es para quien no la ve. */
export interface CifraDeActividad {
  valor: string;
  unidad: string;
  etiqueta: string;
}

const SIN_DATO = "—";

/** «11,2 km» → «11,2» y «km»; «5:12/km» → «5:12» y «/km». */
function partir(texto: string): { valor: string; unidad: string } {
  const barra = texto.indexOf("/");
  if (barra > 0 && !texto.includes(" ")) return { valor: texto.slice(0, barra), unidad: texto.slice(barra) };
  const i = texto.lastIndexOf(" ");
  return i < 0 ? { valor: texto, unidad: "" } : { valor: texto.slice(0, i), unidad: texto.slice(i + 1) };
}

/** La cifra de un formateador de la casa, o nada si no hay dato. */
function cifra(texto: string, etiqueta: string): CifraDeActividad | null {
  return texto === SIN_DATO ? null : { ...partir(texto), etiqueta };
}

/** La cifra escrita seguida: «26 min», «5:12/km». */
export function cifraEscrita(c: Pick<CifraDeActividad, "valor" | "unidad">): string {
  return c.unidad.startsWith("/") ? `${c.valor}${c.unidad}` : `${c.valor} ${c.unidad}`.trim();
}

/**
 * Las cifras de la fila, tres como mucho y en este orden: tiempo, distancia y
 * la que manda en su disciplina (ritmo corriendo y nadando; vatios en bici, o
 * la velocidad si no hay potenciómetro). Si esa falta, el pulso medio.
 */
export function cifrasDeLaActividad(a: ActividadDelDia): CifraDeActividad[] {
  const disciplina = sportToDiscipline(a.sport_type);
  const tiempo = a.moving_time_s && a.moving_time_s > 0 ? { ...cifraDeDuracion(a.moving_time_s), etiqueta: "tiempo" } : null;
  const distancia = a.distance_m && a.distance_m > 0 ? cifra(formatDistance(a.distance_m, disciplina), "distancia") : null;
  const pulso = a.has_heartrate ? cifra(formatHR(a.average_heartrate), "pulso medio") : null;
  let propia: CifraDeActividad | null = null;
  if (disciplina === "carrera") propia = cifra(formatPace(a.average_speed_ms), "ritmo");
  else if (disciplina === "natacion") propia = cifra(formatSwimPace(a.average_speed_ms), "ritmo");
  else if (disciplina === "ciclismo") {
    propia = cifra(formatPower(a.average_watts), "potencia media") ?? cifra(formatSpeed(a.average_speed_ms), "velocidad media");
  }
  return [tiempo, distancia, propia ?? pulso].filter((c): c is CifraDeActividad => c !== null);
}

/** El icono de una actividad: su disciplina, o la fuerza. */
export interface IconoDeActividad {
  disciplina: DisciplineCode | null;
  fuerza: boolean;
}

/** Una actividad lista para su fila. */
export interface FilaDeActividad extends IconoDeActividad {
  id: string;
  /** El que le puso el atleta o su reloj; si no, el de su deporte. */
  nombre: string;
  /** «Carrera», «Bici», «Trail», «Fuerza»: el deporte en una palabra. */
  deporte: string;
  /** «08:05», la del reloj del atleta; `null` si la fuente no trae hora. */
  hora: string | null;
  cifras: CifraDeActividad[];
  /** Su detalle, con el origen para que «volver» traiga de vuelta al día. */
  href: string;
  /** La fila entera, para el lector de pantalla. */
  leido: string;
  /** Solo lo que llega del reloj (intervals.icu) se puede emparejar a mano. */
  emparejable: boolean;
  /** Para el diálogo de emparejar. */
  inicio: string;
  emparejadaCon: string | null;
  manual: boolean;
}

export function filaDeActividad(a: ActividadDelDia): FilaDeActividad {
  const deporte = sportLabel(a.sport_type);
  const nombre = a.name?.trim() || deporte;
  const hora = a.sin_hora ? null : formatTimeShort(a.start_date_local);
  const cifras = cifrasDeLaActividad(a);
  // El tiempo y la distancia se entienden por su unidad; la tercera se nombra.
  const dichas = cifras.map((c, i) => (i < 2 && c.etiqueta !== "pulso medio" ? cifraEscrita(c) : `${c.etiqueta} ${cifraEscrita(c)}`));
  return {
    id: a.id,
    nombre,
    deporte,
    disciplina: sportToDiscipline(a.sport_type),
    fuerza: esDeporteDeFuerza(a.sport_type),
    hora,
    cifras,
    href: hrefDeLaActividad(a.id, { desde: "calendario" }),
    leido: [[nombre, hora].filter(Boolean).join(", "), dichas.join(", ")].filter(Boolean).join(". "),
    emparejable: esIdIntervals(a.id),
    inicio: a.start_date_local,
    emparejadaCon: a.matched_assignment_id ?? null,
    manual: a.manual_pair === true,
  };
}

/**
 * El titular de un día sin plan y con actividades: lo que se hizo. Una, su
 * deporte («Carrera»); dos distintas, las dos, como el encadenado («Bici +
 * Carrera»); dos iguales o más de dos, cuántas («3 actividades»). Los iconos,
 * los deportes distintos en su orden, dos como mucho (los que caben).
 */
export function titularDelDia(filas: readonly FilaDeActividad[]): { titulo: string; iconos: IconoDeActividad[] } {
  const iconos: IconoDeActividad[] = [];
  for (const f of filas) {
    if (!iconos.some((i) => i.disciplina === f.disciplina && i.fuerza === f.fuerza)) iconos.push({ disciplina: f.disciplina, fuerza: f.fuerza });
  }
  const deportes = filas.map((f) => f.deporte);
  const titulo =
    filas.length === 1
      ? deportes[0]!
      : filas.length === 2 && deportes[0] !== deportes[1]
        ? deportes.join(" + ")
        : `${filas.length} actividades`;
  return { titulo, iconos: iconos.slice(0, 2) };
}

/** Una cifra de cabecera (la forma de `CifrasDeCabecera`). */
export interface TotalDelDia {
  etiqueta: string;
  valor: string;
  unidad: string;
}

/** Con varias actividades, lo que suman: el tiempo y la distancia. Con una, nada (ya lo dice su fila). */
export function totalesDelDia(actividades: readonly ActividadDelDia[]): TotalDelDia[] {
  if (actividades.length < 2) return [];
  const segundos = actividades.reduce((n, a) => n + (a.moving_time_s && a.moving_time_s > 0 ? a.moving_time_s : 0), 0);
  const metros = actividades.reduce((n, a) => n + (a.distance_m && a.distance_m > 0 ? a.distance_m : 0), 0);
  const totales: TotalDelDia[] = [];
  if (segundos > 0) totales.push({ etiqueta: "Tiempo", ...cifraDeDuracion(segundos) });
  if (metros > 0) totales.push({ etiqueta: "Distancia", ...partir(formatDistance(metros, null)) });
  return totales;
}

/**
 * Lo que dice un día sin plan y sin actividades (`FichaDeDescanso`). Nexo no
 * trae solo lo del reloj (`lib/intervals-icu/reloj-automatico.ts`): hoy y
 * antes dice lo que sí funciona, subir la actividad; de un día que no ha
 * llegado solo se sabe que no hay nada planificado.
 */
export function textosDelDescanso(fecha: string, hoy: string): { titulo: string; detalle: string | null } {
  if (fecha > hoy) return { titulo: "No hay nada planificado para este día", detalle: null };
  if (fecha === hoy) return { titulo: "No hay entreno planificado hoy", detalle: "Si entrenas por tu cuenta, sube aquí la actividad." };
  return { titulo: "No había entreno planificado este día", detalle: "Si entrenaste por tu cuenta, sube aquí la actividad." };
}

/** La línea discreta que dice que ese día no había plan. */
export function lineaDeSinPlan(fecha: string, hoy: string): string {
  return fecha === hoy ? "No hay entreno planificado hoy." : "No había entreno planificado este día.";
}
