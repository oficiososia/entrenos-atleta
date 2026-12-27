/**
 * enlace.ts — EL ENLACE A LA FICHA de una sesión (`/calendario/dia/FECHA`), en
 * UN sitio. PURO. Lo usan las pantallas que la abren («Hoy», la agenda del
 * Calendario, el detalle de una actividad, la fuerza guiada, el chat) y la propia ficha
 * (su selector de sesiones y su «volver»).
 *
 * Dos cosas viajan en la dirección:
 *   · `?sesion=<id>`: QUÉ sesión del día se pulsó. Sin ella la ficha enseña la
 *     primera pendiente, y el elemento compartido solo casaba con esa.
 *   · `?desde=hoy`, `semana`, `avisos` o `chat`: DE DÓNDE se vino, para que «volver»
 *     diga y lleve al sitio de verdad (`vueltaDesde`, en
 *     `lib/avisos/destinos.ts`, es quien lo traduce a un rótulo y un sitio).
 *     Sin ella se vino del mes del Calendario, que es lo de siempre.
 *
 * Los ids son los de la asignación (uuid): no llevan nada del atleta.
 */

/** De dónde se abrió la ficha. El Calendario no se dice: es el origen por defecto. */
export type OrigenDeLaFicha = "hoy" | "semana" | "avisos" | "chat";

/** `?desde=` tal cual llega de la dirección → un origen conocido, o `null`. */
export function origenDeLaFicha(valor: string | readonly string[] | null | undefined): OrigenDeLaFicha | null {
  return valor === "hoy" || valor === "semana" || valor === "avisos" || valor === "chat" ? valor : null;
}

/** La dirección de la ficha de `sesion` el día `fecha`, viniendo de `desde`. */
export function hrefDeLaFicha(
  fecha: string,
  { sesion, desde }: { sesion?: string | null; desde?: OrigenDeLaFicha | null } = {},
): string {
  const q = new URLSearchParams();
  if (sesion) q.set("sesion", sesion);
  if (desde) q.set("desde", desde);
  const cola = q.toString();
  return cola ? `/calendario/dia/${fecha}?${cola}` : `/calendario/dia/${fecha}`;
}

/** La fuerza guiada de una sesión; `desde` viaja para que su vuelta lo conserve. */
export function hrefDeLaFuerzaGuiada(
  id: string,
  { empezar = false, desde }: { empezar?: boolean; desde?: OrigenDeLaFicha | null } = {},
): string {
  const q = new URLSearchParams();
  if (empezar) q.set("empezar", "1");
  if (desde) q.set("desde", desde);
  const cola = q.toString();
  return cola ? `/fuerza/${id}?${cola}` : `/fuerza/${id}`;
}

/**
 * El detalle de una actividad abierto desde la ficha del día
 * (`?desde=calendario`) o desde «Hoy» (`?desde=hoy`): le dice de dónde se vino,
 * para que su «volver» traiga de vuelta aquí y no a la lista de Actividades.
 */
export function hrefDeLaActividad(id: string, { desde }: { desde?: "calendario" | "hoy" | null } = {}): string {
  const ruta = `/actividades/${encodeURIComponent(id)}`;
  return desde ? `${ruta}?desde=${desde}` : ruta;
}

/**
 * A dónde vuelve la ficha cuando se vino de «Hoy»: a hoy, o al día que se
 * estaba mirando allí (`/?day=`; «Hoy» ignora un día fuera de su semana).
 */
export function volverAHoy(fecha: string, hoy: string): string {
  return fecha === hoy ? "/" : `/?day=${fecha}`;
}

/**
 * El id que lleva el elemento compartido de la ficha: el de la sesión PULSADA
 * si es una de las suyas (en un encadenado puede ser cualquiera de los
 * tramos), y si no la primera. Las dos puntas de la pareja tienen que decir el
 * mismo: la otra es la tarjeta o la fila que se pulsó.
 */
export function idCompartido(sesiones: readonly { id: string }[], pedida: string | null | undefined): string | null {
  if (sesiones.length === 0) return null;
  return pedida && sesiones.some((s) => s.id === pedida) ? pedida : sesiones[0]!.id;
}
