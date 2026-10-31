/**
 * El gesto de deslizar en horizontal para cambiar de día (Hoy) o de periodo
 * (Calendario): las decisiones, sin DOM. Lo usa `useDeslizarParaCambiar`
 * (`components/ui/use-deslizar-para-cambiar.ts`), que pone los eventos.
 *
 * Las reglas, en números:
 *  · Un gesto que empieza a menos de `BORDE` px del borde de la pantalla no es
 *    nuestro: es el «atrás» de iOS (y el «adelante», por la derecha).
 *  · Hasta que el dedo no se ha movido `HOLGURA` px no se decide nada; entonces
 *    es HORIZONTAL si se ha ido más de lado que de arriba abajo, y si no, es
 *    scroll y se suelta (el navegador ya lo está desplazando: `pan-y`).
 *  · Cambia si al soltar el dedo ha recorrido `UMBRAL` px de lado y más de lado
 *    que en vertical. Izquierda → lo siguiente; derecha → lo anterior.
 *  · Mientras se arrastra, la tarjeta sigue al dedo con resistencia: nunca más
 *    de `TOPE` px, y la mitad de eso hacia un lado donde no hay nada.
 */

/** Recorrido lateral mínimo para cambiar, en px. */
export const UMBRAL = 56;
/** Franja del borde de la pantalla que se deja al sistema (atrás de iOS), en px. */
export const BORDE = 24;
/** Movimiento a partir del cual se decide si el gesto es lateral o scroll, en px. */
export const HOLGURA = 10;
/** Lo más que se desplaza la tarjeta siguiendo al dedo, en px. */
export const TOPE = 72;

export type Direccion = "siguiente" | "anterior";

/** ¿Empieza en la franja del borde que es del sistema? */
export function empiezaEnElBorde(x: number, anchoDePantalla: number, borde = BORDE): boolean {
  return x < borde || x > anchoDePantalla - borde;
}

/** Con el desplazamiento hasta ahora: aún no se sabe, es lateral, o es scroll. */
export function reconocer(dx: number, dy: number, holgura = HOLGURA): "esperando" | "horizontal" | "vertical" {
  if (Math.abs(dx) < holgura && Math.abs(dy) < holgura) return "esperando";
  return Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
}

/** Hacia dónde lleva un desplazamiento lateral: el dedo a la izquierda pide lo siguiente. */
export function direccionDe(dx: number): Direccion {
  return dx < 0 ? "siguiente" : "anterior";
}

/**
 * Lo que se mueve la tarjeta con el dedo `dx` px desplazado: crece rápido al
 * principio y se frena acercándose a `TOPE` (sin llegar). Hacia un lado sin
 * nada (`hayAlgo = false`), la mitad: se nota que ahí no hay más.
 */
export function seguirAlDedo(dx: number, hayAlgo: boolean, tope = TOPE): number {
  const max = hayAlgo ? tope : tope / 2;
  const d = Math.abs(dx);
  if (d === 0) return 0;
  return Math.sign(dx) * ((max * d) / (d + max * 2));
}

/**
 * Al soltar: a dónde cambiar, o `null` si no llega al umbral, si ha ido más en
 * vertical que de lado o si hacia ese lado no hay nada.
 */
export function decidir(
  dx: number,
  dy: number,
  hay: { siguiente: boolean; anterior: boolean },
  umbral = UMBRAL,
): Direccion | null {
  if (Math.abs(dx) < umbral || Math.abs(dx) <= Math.abs(dy)) return null;
  const dir = direccionDe(dx);
  return hay[dir] ? dir : null;
}
