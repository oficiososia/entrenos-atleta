/**
 * Rumbo en grados → palabra cardinal («suroeste»). Lo usan las frases de viento
 * de «Dónde entrenar» (`app/(app)/donde-entrenar/viento-texto.ts`) y la tarjeta
 * del tiempo de la sesión (`lib/meteo/tiempo-de-la-sesion.ts`). Puro, sin red.
 */

const CARDINALES = [
  "norte",
  "noreste",
  "este",
  "sureste",
  "sur",
  "suroeste",
  "oeste",
  "noroeste",
] as const;

/**
 * 234° → «suroeste». Redondea al más cercano de los 8 rumbos cardinales: para
 * una frase hablada («viento del suroeste») no hace falta más resolución, y
 * los 16 rumbos intermedios (OSO, SSO...) no son vocabulario común.
 */
export function cardinalDe(direccionGrados: number): string {
  const normalizado = ((direccionGrados % 360) + 360) % 360;
  const indice = Math.round(normalizado / 45) % 8;
  return CARDINALES[indice];
}
