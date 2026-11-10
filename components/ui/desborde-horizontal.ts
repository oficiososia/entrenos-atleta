/**
 * Cuánto sobra a cada lado de una fila deslizable y, de ahí, cuánto fundido y
 * qué flechas pinta `desplazable-horizontal.tsx` (pulido 10-nov-2026).
 *
 * Antes el fundido era siempre de 44 px: si solo sobraban 3 px, tapaba una
 * columna entera. Ahora:
 *  · si en total sobra menos de `UMBRAL_DESBORDE` px no hay nada que deslizar
 *    (ni fundido ni flechas);
 *  · el fundido de cada lado mide lo que queda por ver a ese lado, hasta 44;
 *  · la flecha solo sale si a ese lado queda desplazamiento real (> umbral).
 *
 * Función pura: la llama el componente al medir y la prueba su test.
 */
export const FUNDIDO_MAXIMO = 44;
export const UMBRAL_DESBORDE = 8;

export type Desborde = {
  /** Ancho del fundido a la izquierda, en px (0 si no hay más por ahí). */
  fundidoIzq: number;
  fundidoDer: number;
  /** Si sale la flecha «anteriores» / «siguientes». */
  antes: boolean;
  despues: boolean;
};

export const SIN_DESBORDE: Desborde = { fundidoIzq: 0, fundidoDer: 0, antes: false, despues: false };

export function medirDesborde(scrollLeft: number, clientWidth: number, scrollWidth: number): Desborde {
  const total = scrollWidth - clientWidth;
  if (!(total >= UMBRAL_DESBORDE)) return SIN_DESBORDE;
  const izq = Math.max(0, Math.min(total, scrollLeft));
  const der = Math.max(0, total - izq);
  return {
    fundidoIzq: Math.round(Math.min(FUNDIDO_MAXIMO, izq)),
    fundidoDer: Math.round(Math.min(FUNDIDO_MAXIMO, der)),
    antes: izq > UMBRAL_DESBORDE,
    despues: der > UMBRAL_DESBORDE,
  };
}
