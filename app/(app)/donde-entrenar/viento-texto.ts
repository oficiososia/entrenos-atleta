import { componenteEnContraKmh, PARAMETROS_VIENTO_POR_DEFECTO, type VientoEnRuta } from "@/lib/rutas/viento";

/**
 * Traduce el viento que ya calcula `lib/rutas/viento.ts` a las palabras que
 * ve el atleta en `/tramos`.
 *
 * Módulo PURO y con tests aparte, mismo patrón que `viento.ts`: sin red, sin
 * BD. Vive aquí y no en `lib/rutas/` porque es presentación (frases en
 * español, no puntuación de rumbos) y esta carpeta es la única que este
 * agente puede tocar — `lib/rutas/` está en manos de otro.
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

/**
 * Cuánto del viento tiene que ir de cara para poder DECIR que va de cara.
 *
 * Con un simple «componente > 0» valdría un rumbo a 89° del viento —o sea, de
 * costado— y la frase sería falsa: el atleta leería «sales de cara» y sentiría
 * el viento en la oreja. 0,5 equivale a estar dentro de 60° de la dirección del
 * viento (cos 60° = 0,5), que ya es de cara de verdad.
 *
 * Importa porque el bucle que se enseña primero NO es necesariamente el más de
 * cara: `ordenarBucles` mira antes la banda de ajuste de distancia. El primero
 * puede ser uno cualquiera, así que la frase hay que ganársela.
 */
const FRACCION_MINIMA_DE_CARA = 0.5;

export interface ResumenViento {
  /** «Viento del suroeste, 18 km/h». */
  frase: string;
  /** Por qué la ruta propuesta sale de cara y vuelve a favor. `null` si el rumbo de salida no va de cara (no hay nada que explicar). */
  explicacionSalida: string | null;
}

/**
 * Resume el viento para la pantalla, o `null` si no hay nada que decir.
 *
 * Dos motivos para devolver `null`, y los dos son intencionados:
 *  - no hay dato de viento (falló la meteo, o no se pidió);
 *  - el viento está por debajo de `parametros.umbralVientoKmh`: a esa
 *    velocidad `puntuarRumboPorViento` ya no corrige nada (ver su doctrina,
 *    Yamashita et al. 2024), así que hablar de él sería ruido en pantalla.
 *
 * `rumboSalida` es el rumbo del PRIMER bucle que se enseña (el mejor
 * ordenado por `ordenarBucles`). Si ese rumbo sale de cara según el viento,
 * se añade la explicación de por qué eso es lo que conviene.
 */
export function describirViento(
  viento: VientoEnRuta | null,
  rumboSalida: number | null,
  parametros = PARAMETROS_VIENTO_POR_DEFECTO,
): ResumenViento | null {
  if (!viento) return null;
  if (viento.velocidadKmh < parametros.umbralVientoKmh) return null;

  const velocidad = Math.round(viento.velocidadKmh);
  const frase = `Viento del ${cardinalDe(viento.direccionGrados)}, ${velocidad} km/h`;

  let explicacionSalida: string | null = null;
  if (
    rumboSalida !== null &&
    componenteEnContraKmh(rumboSalida, viento) >=
      FRACCION_MINIMA_DE_CARA * viento.velocidadKmh
  ) {
    explicacionSalida =
      "Esta ruta sale de cara y vuelve a favor: el tramo duro cae al principio, cuando estás fresco.";
  }

  return { frase, explicacionSalida };
}
