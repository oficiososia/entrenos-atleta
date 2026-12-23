/**
 * EL VOLUMEN POR SEMANAS (Analítica nueva, 23-dic-2026): de los resúmenes de
 * las actividades de las últimas `semanas` (12) a lo que pinta «Volumen»: las
 * horas de cada semana repartidas por deporte, la media de las semanas
 * ANTERIORES (la actual va a medias y la bajaría) y esta semana por deporte.
 * PURO, con su test al lado. Semanas de lunes a domingo, en fecha local
 * (`start_date_local`), como el Calendario.
 */
import { sportToDiscipline } from "@/lib/actividades/discipline";

export type DeporteDeVolumen = "ciclismo" | "natacion" | "carrera" | "otros";

/**
 * El orden de la pila, de abajo arriba: bici, natación y carrera. La natación
 * va EN MEDIO a propósito: el ámbar de la bici y el verde de la carrera se
 * confunden con protanopía (ΔE 6,2), y con el azul entre los dos cada vecino
 * se separa (validado con `dataviz`).
 */
export const DEPORTES_DE_VOLUMEN: readonly DeporteDeVolumen[] = ["ciclismo", "natacion", "carrera", "otros"];

export const NOMBRE_DE_DEPORTE: Readonly<Record<DeporteDeVolumen, string>> = {
  ciclismo: "Bici",
  natacion: "Natación",
  carrera: "Carrera",
  otros: "Otros",
};

export interface SemanaDeVolumen {
  /** El lunes (`AAAA-MM-DD`). */
  lunes: string;
  /** Segundos por deporte. */
  segundos: Record<DeporteDeVolumen, number>;
  total: number;
}

export interface DeporteDeLaSemana {
  deporte: DeporteDeVolumen;
  segundos: number;
  metros: number;
  sesiones: number;
}

export interface VolumenSemanal {
  /** De la más antigua a la actual (la última). */
  semanas: SemanaDeVolumen[];
  /** Media (s) de las semanas anteriores desde la primera con algo; `null` si no hay ninguna. */
  media: number | null;
  /** Cuántas semanas entran en la media. */
  semanasDeLaMedia: number;
  /** Esta semana, deporte a deporte (solo los que tienen algo). */
  estaSemana: DeporteDeLaSemana[];
}

interface ActividadDeVolumen {
  sport_type: string | null;
  start_date_local: string;
  moving_time_s: number | null;
  distance_m: number | null;
}

function masDias(dia: string, n: number): string {
  const d = new Date(`${dia}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** El lunes de la semana de `dia`. */
export function lunesDe(dia: string): string {
  const d = new Date(`${dia.slice(0, 10)}T00:00:00Z`);
  return masDias(dia.slice(0, 10), -((d.getUTCDay() + 6) % 7));
}

/** El lunes de hace `semanas − 1` semanas: desde dónde hay que leer. */
export function primerLunes(hoy: string, semanas = 12): string {
  return masDias(lunesDe(hoy), -7 * (semanas - 1));
}

export function volumenSemanal(actividades: readonly ActividadDeVolumen[], hoy: string, semanas = 12): VolumenSemanal {
  const desde = primerLunes(hoy, semanas);
  const lista: SemanaDeVolumen[] = Array.from({ length: semanas }, (_, i) => ({
    lunes: masDias(desde, i * 7),
    segundos: { ciclismo: 0, natacion: 0, carrera: 0, otros: 0 },
    total: 0,
  }));
  const porLunes = new Map(lista.map((s) => [s.lunes, s]));
  const esta = new Map<DeporteDeVolumen, DeporteDeLaSemana>();
  const lunesDeHoy = lunesDe(hoy);

  for (const a of actividades) {
    const s = a.moving_time_s ?? 0;
    if (!(s > 0) || !a.start_date_local) continue;
    const lunes = lunesDe(a.start_date_local);
    const semana = porLunes.get(lunes);
    if (!semana) continue;
    const deporte: DeporteDeVolumen = sportToDiscipline(a.sport_type) ?? "otros";
    semana.segundos[deporte] += s;
    semana.total += s;
    if (lunes === lunesDeHoy) {
      const d = esta.get(deporte) ?? { deporte, segundos: 0, metros: 0, sesiones: 0 };
      d.segundos += s;
      d.metros += a.distance_m ?? 0;
      d.sesiones += 1;
      esta.set(deporte, d);
    }
  }

  const anteriores = lista.slice(0, -1);
  const primera = anteriores.findIndex((s) => s.total > 0);
  const cuentan = primera < 0 ? [] : anteriores.slice(primera);
  return {
    semanas: lista,
    media: cuentan.length > 0 ? cuentan.reduce((t, s) => t + s.total, 0) / cuentan.length : null,
    semanasDeLaMedia: cuentan.length,
    estaSemana: DEPORTES_DE_VOLUMEN.flatMap((d) => (esta.has(d) ? [esta.get(d)!] : [])),
  };
}

/** «12 h 24» · «45 min» · «0 min»: horas y minutos, sin decimales. */
export function horasYMinutos(segundos: number): string {
  const min = Math.round(Math.max(0, segundos) / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
}
