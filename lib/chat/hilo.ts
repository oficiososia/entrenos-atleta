/**
 * EL HILO de una conversación, ya ordenado en filas que se pintan tal cual.
 *
 * Vale para los dos chats (el del entrenador y el del grupo): cada uno dice
 * cómo leer lo mínimo de su mensaje (`leer`) y aquí se decide lo que es de
 * todos:
 *
 *   · el SEPARADOR de día con su hora («Hoy 10:12»): al cambiar de día o tras
 *     una hora de silencio. Es la única hora a la vista; mensaje a mensaje la
 *     oye solo el lector de pantalla;
 *   · las TANDAS: mensajes seguidos del mismo autor con menos de diez minutos
 *     entre ellos. El primero lleva el nombre; el último, la cola y el avatar;
 *   · la raya «N mensajes nuevos» delante del primero que no se había leído.
 *
 * Puro: sin reloj propio (el «hoy» se le da), sin DOM.
 */

export const ZONA = "Europe/Madrid";

/** Un hueco así o mayor vuelve a decir la hora. */
export const HUECO_DE_HORA_MS = 60 * 60_000;
/** Dos mensajes del mismo autor a menos de esto son la misma tanda. */
export const HUECO_DE_TANDA_MS = 10 * 60_000;

export interface DatoDelMensaje {
  id: string;
  /** ISO. */
  cuando: string;
  /** Quién lo escribe: cualquier clave estable (un id, «yo», «entrenador»). */
  autor: string;
  /** Avisos del sistema: van centrados, nunca en tanda. */
  suelto?: boolean;
}

export type Fila<T> =
  | { tipo: "dia"; clave: string; dia: string; hora: string; cuando: string }
  | { tipo: "nuevos"; clave: string; cuantos: number }
  | { tipo: "mensaje"; clave: string; mensaje: T; primero: boolean; ultimo: boolean; hora: string };

const FECHA = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" });
const HORA = new Intl.DateTimeFormat("es-ES", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const DIA_CERCANO = new Intl.DateTimeFormat("es-ES", { timeZone: ZONA, weekday: "long" });
const DIA_LEJANO = new Intl.DateTimeFormat("es-ES", { timeZone: ZONA, weekday: "short", day: "numeric", month: "short" });
const DIA_DE_OTRO_ANO = new Intl.DateTimeFormat("es-ES", { timeZone: ZONA, day: "numeric", month: "short", year: "numeric" });

/** `AAAA-MM-DD` en Madrid. */
export function fechaEnMadrid(instante: Date): string {
  return FECHA.format(instante);
}

/** `HH:MM` en Madrid. */
export function horaEnMadrid(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : HORA.format(d);
}

function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 86_400_000);
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** «Hoy», «Ayer», «Lunes» (esta semana), «lun, 14 dic» o «14 dic 2025». */
export function etiquetaDelDia(iso: string, hoy: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dia = fechaEnMadrid(d);
  const hace = diasEntre(dia, hoy);
  if (hace === 0) return "Hoy";
  if (hace === 1) return "Ayer";
  if (hace > 1 && hace < 7) return mayuscula(DIA_CERCANO.format(d));
  if (dia.slice(0, 4) !== hoy.slice(0, 4)) return DIA_DE_OTRO_ANO.format(d).replace(/\./g, "");
  return mayuscula(DIA_LEJANO.format(d).replace(/\./g, ""));
}

/**
 * La hora de la lista de conversaciones: la hora si es de hoy, «Ayer», el día
 * de la semana si es de esta, y la fecha corta si es de antes.
 */
export function cuandoEnLaLista(iso: string, hoy: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dia = fechaEnMadrid(d);
  if (dia === hoy) return HORA.format(d);
  const etiqueta = etiquetaDelDia(iso, hoy);
  return etiqueta.replace(/^(\p{L}{3})\p{L}*,/u, "$1");
}

export interface OpcionesDelHilo {
  /** `AAAA-MM-DD` de hoy en Madrid. */
  hoy: string;
  /** El primer mensaje que no se había leído al abrir: delante va la raya. */
  primerNoLeido?: string | null;
  /** Cuántos había sin leer al abrir (lo que dice la raya). */
  cuantosNuevos?: number;
}

/** Los mensajes (del más antiguo al más reciente) convertidos en filas. */
export function construirHilo<T>(mensajes: readonly T[], leer: (m: T) => DatoDelMensaje, opciones: OpcionesDelHilo): Fila<T>[] {
  const filas: Fila<T>[] = [];
  const datos = mensajes.map(leer);

  for (let i = 0; i < mensajes.length; i += 1) {
    const d = datos[i];
    const previo = i > 0 ? datos[i - 1] : null;
    const t = Date.parse(d.cuando);
    const tPrevio = previo ? Date.parse(previo.cuando) : Number.NaN;
    const dia = fechaEnMadrid(new Date(d.cuando));
    const cambiaElDia = !previo || fechaEnMadrid(new Date(previo.cuando)) !== dia;
    const hayHueco = !cambiaElDia && Number.isFinite(t) && Number.isFinite(tPrevio) && t - tPrevio >= HUECO_DE_HORA_MS;
    const separador = cambiaElDia || hayHueco;
    const raya = opciones.primerNoLeido === d.id && (opciones.cuantosNuevos ?? 0) > 0;

    if (separador) {
      filas.push({ tipo: "dia", clave: `dia-${d.id}`, dia: etiquetaDelDia(d.cuando, opciones.hoy), hora: horaEnMadrid(d.cuando), cuando: d.cuando });
    }
    if (raya) filas.push({ tipo: "nuevos", clave: `nuevos-${d.id}`, cuantos: opciones.cuantosNuevos ?? 0 });

    const siguePrevio =
      !separador &&
      !raya &&
      !!previo &&
      !d.suelto &&
      !previo.suelto &&
      previo.autor === d.autor &&
      Number.isFinite(t) &&
      Number.isFinite(tPrevio) &&
      t - tPrevio < HUECO_DE_TANDA_MS;

    const anterior = filas.at(-1);
    if (siguePrevio && anterior?.tipo === "mensaje") anterior.ultimo = false;
    filas.push({ tipo: "mensaje", clave: d.id, mensaje: mensajes[i], primero: !siguePrevio, ultimo: true, hora: horaEnMadrid(d.cuando) });
  }
  return filas;
}
