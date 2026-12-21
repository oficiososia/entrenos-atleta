/**
 * EL REPARTO DEL CALENTAMIENTO Y DE LA VUELTA A LA CALMA sobre el camino real.
 *
 * El camino de casa al sitio casi nunca mide lo que pide el calentamiento:
 *  · si el camino es MÁS CORTO, se calienta todo el camino y, al llegar, falta
 *    algo: se dice cuánto («al llegar, 1,2 km más por allí»);
 *  · si es MÁS LARGO, los primeros metros son solo de ir, aún más suave, y el
 *    calentamiento de la sesión se hace en los últimos: así se llega caliente
 *    al sitio y no frío tras un calentamiento que acabó hace rato.
 *
 * La vuelta, igual al revés: la vuelta a la calma va primero y el resto del
 * camino a casa, suave; si el camino se queda corto, se dice cuánto alargarla.
 *
 * Por debajo de `HOLGURA_M` no se dice nada: nadie calienta 300 m exactos.
 *
 * PURO, con su test al lado.
 */
import type { ParteSuave } from "./sesion";

/** Diferencias más pequeñas no se dicen. Valor nuestro. */
export const HOLGURA_M = 300;

export interface RepartoDelCalentamiento {
  /** Metros del principio del camino que son solo de ir, más suave que el calentamiento. */
  antesM: number;
  /** Metros del camino que son el calentamiento de la sesión. */
  calentamientoM: number;
  /** Lo que falta del calentamiento al llegar al sitio. */
  faltaM: number;
}

export function repartoDelCalentamiento(calentamiento: Pick<ParteSuave, "metros"> | null, caminoM: number): RepartoDelCalentamiento {
  const camino = Math.max(0, Math.round(caminoM));
  if (!calentamiento) return { antesM: 0, calentamientoM: camino, faltaM: 0 };
  const pedido = Math.round(calentamiento.metros);
  const diferencia = camino - pedido;
  if (Math.abs(diferencia) < HOLGURA_M) return { antesM: 0, calentamientoM: camino, faltaM: 0 };
  if (diferencia > 0) return { antesM: diferencia, calentamientoM: pedido, faltaM: 0 };
  return { antesM: 0, calentamientoM: camino, faltaM: -diferencia };
}

export interface RepartoDeLaVuelta {
  /** Los primeros metros del camino a casa: la vuelta a la calma de la sesión. */
  calmaM: number;
  /** El resto del camino, suave. */
  despuesM: number;
  /** Lo que falta de la vuelta a la calma al llegar a casa. */
  faltaM: number;
}

export function repartoDeLaVuelta(vuelta: Pick<ParteSuave, "metros"> | null, caminoM: number): RepartoDeLaVuelta {
  const camino = Math.max(0, Math.round(caminoM));
  if (!vuelta) return { calmaM: camino, despuesM: 0, faltaM: 0 };
  const pedido = Math.round(vuelta.metros);
  const diferencia = camino - pedido;
  if (Math.abs(diferencia) < HOLGURA_M) return { calmaM: camino, despuesM: 0, faltaM: 0 };
  if (diferencia > 0) return { calmaM: pedido, despuesM: diferencia, faltaM: 0 };
  return { calmaM: camino, despuesM: 0, faltaM: -diferencia };
}

const km = (m: number) => `${(Math.round(m / 100) / 10).toLocaleString("es-ES")} km`;
const min = (s: number) => `${Math.max(1, Math.round(s / 60))}′`;

/** «15′ en Z2: los primeros 1,4 km, solo de ir; el calentamiento, los últimos 2,5 km». */
export function textoDelCalentamiento(parte: ParteSuave | null, r: RepartoDelCalentamiento): string {
  if (!parte) return `${km(r.calentamientoM)} suaves hasta el sitio`;
  const cabeza = `${min(parte.segundos)} en ${parte.zona}`;
  if (r.antesM > 0) return `${cabeza}: los primeros ${km(r.antesM)}, solo de ir y muy suave; el calentamiento, los últimos ${km(r.calentamientoM)}`;
  if (r.faltaM > 0) return `${cabeza}: ${km(r.calentamientoM)} hasta el sitio y, al llegar, ${km(r.faltaM)} más por allí`;
  return `${cabeza}: ${km(r.calentamientoM)} hasta el sitio`;
}

/** «10′ en Z1: los primeros 2 km; el resto, 1,3 km, suave hasta casa». */
export function textoDeLaVuelta(parte: ParteSuave | null, r: RepartoDeLaVuelta): string {
  if (!parte) return `${km(r.calmaM)} suaves hasta casa`;
  const cabeza = `${min(parte.segundos)} en ${parte.zona}`;
  if (r.despuesM > 0) return `${cabeza}: los primeros ${km(r.calmaM)}; el resto, ${km(r.despuesM)}, suave hasta casa`;
  if (r.faltaM > 0) return `${cabeza}: ${km(r.calmaM)} hasta casa; alárgala ${km(r.faltaM)}`;
  return `${cabeza}: ${km(r.calmaM)} hasta casa`;
}
