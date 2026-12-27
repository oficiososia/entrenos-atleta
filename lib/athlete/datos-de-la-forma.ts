/**
 * datos-de-la-forma.ts — HASTA QUÉ DÍA SE SABE LA FORMA (27-dic-2026). PURO; lo
 * prueba `datos-de-la-forma.test.ts`.
 *
 * El PMC pone un cero en cada día sin carga. Si el atleta descansó es verdad;
 * si lo que pasa es que no han llegado sus actividades, la fatiga cae sola y la
 * frescura sube como si hubiera descansado (+24, en verde). Aquí se decide cuál
 * de las dos cosas se puede decir, con la MISMA regla que «Tu semana»
 * (`estadoDeLosDatos`): esto solo le prepara lo que necesita.
 *
 * Si puede faltar algo, la forma acaba en el último día que se sabe. No se
 * calcula otra cosa: `components/forma/serie.ts` corta la serie, y el cálculo de
 * la carga no se toca.
 */
import type { TramoConDatos } from "@/lib/actividades/hecho-del-dia";

import type { AthleteAssignment } from "./queries";
import { estadoDeLosDatos, type EstadoDeLosDatos, type SesionDeLosDatos } from "./resumen-semanal";
import { lunesDe } from "./vista-del-calendario";

/** Las sesiones de una ventana leída (`fetchVentanaOrThrow`), como las pide la regla. */
export function sesionesDeLaVentana(asignaciones: readonly AthleteAssignment[]): SesionDeLosDatos[] {
  return asignaciones.map((a) => ({ scheduled_date: a.scheduled_date, status: a.status, compliance: a.compliance.kind }));
}

/**
 * ¿Están al día los datos de los que sale la forma de hoy?
 *
 * El último día que se sabe es el de la última actividad o, si es posterior, el
 * de la última sesión que el atleta marcó (hecha u omitida: lo dijo él), pero
 * nunca más allá de la primera sesión en duda: lo de después de un hueco se
 * calcula con el hueco dentro.
 */
export function estadoDeLaForma({
  hoy,
  tramo,
  sesiones,
  serie = [],
}: {
  hoy: string;
  /** `null` = ninguna actividad en lo leído; `undefined` = no se pudo leer. */
  tramo: TramoConDatos | null | undefined;
  /** Las de la semana pasada y esta (`ventana-reciente.ts`). */
  sesiones: readonly SesionDeLosDatos[];
  /** El PMC con su carga: sin tramo, el último día con carga hace de última actividad. */
  serie?: readonly { date: string; tss: number }[];
}): EstadoDeLosDatos {
  const ultimaActividad = tramo?.ultima.slice(0, 10) ?? "";
  const enDuda = sesiones.filter((s) => s.compliance === "sin-dato" && s.scheduled_date > ultimaActividad);
  const primeraEnDuda = enDuda.reduce<string | null>((m, s) => (m == null || s.scheduled_date < m ? s.scheduled_date : m), null);
  const seSabe = (dia: string) => dia <= hoy && (primeraEnDuda == null || dia < primeraEnDuda);

  const dias = [
    ultimaActividad,
    ...sesiones.filter((s) => s.status !== "planned").map((s) => s.scheduled_date),
    ...(tramo ? [] : serie.filter((p) => p.tss > 0).map((p) => p.date)),
  ].filter((d) => d !== "" && seSabe(d));
  const ultima = dias.reduce<string | null>((m, d) => (m == null || d > m ? d : m), null);

  return estadoDeLosDatos({
    lunes: lunesDe(hoy),
    hoy,
    tramo: ultima ? { primera: tramo?.primera ?? ultima, ultima } : tramo,
    sinDato: enDuda.length,
    sesiones,
  });
}

/** El día en que acaba la forma si puede faltar algo después; `null` = llega a hoy. */
export function formaHasta(estado: EstadoDeLosDatos): string | null {
  return estado.tipo === "callado" ? estado.ultima : null;
}
