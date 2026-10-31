/**
 * Arrastrar la hoja inferior hacia abajo para cerrarla: las decisiones, sin
 * DOM. Lo usa `useArrastrarParaCerrar` (`components/ui/use-arrastrar-para-cerrar.ts`),
 * que pone los eventos sobre `<Sheet>` (`components/ui/sheet.tsx`).
 *
 * Es el gemelo VERTICAL de `lib/ui/gesto-horizontal.ts` y reutiliza de él lo
 * que no depende del eje: `reconocer` (hasta `HOLGURA` px no se decide; luego
 * gana el eje por el que más se ha ido) y la curva de resistencia
 * `seguirAlDedo`.
 *
 * Las reglas, en números:
 *  · Tres ZONAS de la hoja: el ASA (la franja de `ALTO_ASA` px de arriba, que
 *    es el objetivo táctil del tirador de 36×4), la CABECERA (el título,
 *    `[data-hoja-cabecera]`) y el CUERPO (todo lo demás).
 *  · El asa arrastra siempre, también hacia arriba (con resistencia).
 *  · La cabecera y el cuerpo solo arrastran HACIA ABAJO; hacia arriba es
 *    scroll y se suelta. El cuerpo, además, solo si su scroll está arriba del
 *    todo: si no, bajar el dedo es subir el contenido, no cerrar.
 *  · Hacia abajo la hoja sigue al dedo sin resistencia; hacia arriba, con
 *    resistencia y nunca más de `TOPE_ARRIBA` px (no hay más hoja que sacar).
 *  · Al soltar se cierra si ha bajado `UMBRAL_CIERRE` de su alto o si el gesto
 *    es rápido (`VELOCIDAD_CIERRE` px/ms hacia abajo, medida en los últimos
 *    `VENTANA_VELOCIDAD` ms); si no, vuelve con el muelle.
 *  · Mientras se arrastra, el fondo se aclara en proporción a lo bajado.
 */

import { HOLGURA, reconocer, seguirAlDedo } from "./gesto-horizontal";

export { HOLGURA };

/** Alto del objetivo táctil del asa, en px (suelo táctil de la casa, `--touch`). */
export const ALTO_ASA = 44;
/** Fracción del alto de la hoja que hay que bajarla para que se cierre al soltar. */
export const UMBRAL_CIERRE = 0.3;
/** Velocidad hacia abajo (px/ms) a partir de la cual un gesto corto también cierra. */
export const VELOCIDAD_CIERRE = 0.5;
/** Lo que mira atrás la velocidad, en ms: el final del gesto, no su media. */
export const VENTANA_VELOCIDAD = 100;
/** Lo más que sube la hoja tirando del asa hacia arriba, en px. */
export const TOPE_ARRIBA = 24;

export type ZonaDeHoja = "asa" | "cabecera" | "cuerpo";

/** Mientras se espera a la holgura: aún no se sabe, es nuestro, o es del navegador. */
export type Inicio = "esperando" | "arrastrar" | "soltar";

/**
 * Con el desplazamiento hasta ahora, ¿el gesto es un arrastre de la hoja?
 * `enLoAlto`: el scroll del cuerpo (y de lo que haya entre el dedo y la hoja)
 * está arriba del todo.
 */
export function decidirInicio(zona: ZonaDeHoja, dx: number, dy: number, enLoAlto: boolean): Inicio {
  const r = reconocer(dx, dy);
  if (r === "esperando") return "esperando";
  if (r === "horizontal") return "soltar";
  if (zona === "asa") return "arrastrar";
  if (dy < 0) return "soltar";
  if (zona === "cabecera") return "arrastrar";
  return enLoAlto ? "arrastrar" : "soltar";
}

/**
 * Antes de decidir, ¿hay que impedir que el navegador empiece su scroll? Sí si
 * el gesto PUEDE acabar siendo nuestro: en el asa siempre; en la cabecera y en
 * el cuerpo en lo alto, si va hacia abajo. Si se dejara pasar ese primer
 * movimiento, iOS arrancaría el rebote del scroll y ya no habría arrastre.
 */
export function retenerMientrasEspera(zona: ZonaDeHoja, dx: number, dy: number, enLoAlto: boolean): boolean {
  if (zona === "asa") return true;
  if (zona === "cuerpo" && !enLoAlto) return false;
  return dy > 0 && dy >= Math.abs(dx);
}

/** Lo que se mueve la hoja con el dedo `dy` px desplazado (positivo = hacia abajo). */
export function seguirLaHoja(dy: number, topeArriba = TOPE_ARRIBA): number {
  if (dy >= 0) return dy;
  return seguirAlDedo(dy, true, topeArriba);
}

/** Opacidad del fondo (1 = la de la hoja abierta) con la hoja bajada `desplazado` px. */
export function opacidadDelFondo(desplazado: number, alto: number): number {
  if (alto <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - desplazado / alto));
}

/** Una muestra del dedo: cuándo (ms) y dónde (px, vertical). */
export interface Muestra {
  t: number;
  y: number;
}

/**
 * Velocidad vertical (px/ms, positiva hacia abajo) en los últimos `ventana` ms
 * de muestras ordenadas por tiempo. Con menos de dos muestras, 0.
 */
export function velocidadDe(muestras: readonly Muestra[], ventana = VENTANA_VELOCIDAD): number {
  if (muestras.length < 2) return 0;
  const ultima = muestras[muestras.length - 1];
  let primera = muestras[0];
  for (let i = muestras.length - 2; i >= 0; i--) {
    primera = muestras[i];
    if (ultima.t - muestras[i].t >= ventana) break;
  }
  const dt = ultima.t - primera.t;
  if (dt <= 0) return 0;
  return (ultima.y - primera.y) / dt;
}

/** Al soltar: ¿se cierra? Por recorrido (≥ 30 % del alto) o por un gesto rápido hacia abajo. */
export function debeCerrar(desplazado: number, velocidad: number, alto: number): boolean {
  if (desplazado <= 0) return false;
  if (alto > 0 && desplazado >= alto * UMBRAL_CIERRE) return true;
  return velocidad >= VELOCIDAD_CIERRE && desplazado >= HOLGURA;
}
