import { distanciaHaversineM, type Punto } from "@/lib/geo";

/**
 * Mide un tramo: cuánto tiene, cuán recto es y cuánto sube.
 */

/** Largo recorriendo la geometría, no en línea recta. */
export function largoDeTramo(coords: readonly Punto[]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += distanciaHaversineM(coords[i - 1], coords[i]);
  }
  return Math.round(total);
}

/**
 * Sinuosidad: lo que mide el tramo dividido por la distancia en línea recta
 * entre sus puntas. 1,0 es una recta perfecta.
 *
 * Importa más de lo que parece. Un tramo de 800 m que da tres vueltas a una
 * manzana mide 800 m, sí, pero hacer ahí una serie es frenar en cada esquina.
 * Para series se quiere recto: por debajo de 1,15 el tramo se corre de un tirón.
 *
 * Un tramo que vuelve a su origen (un bucle) tiene sinuosidad infinita; se
 * devuelve `Infinity` y quien filtre lo descarta solo.
 */
export function sinuosidad(coords: readonly Punto[]): number {
  if (coords.length < 2) return Infinity;

  const recta = distanciaHaversineM(coords[0], coords[coords.length - 1]);
  if (recta === 0) return Infinity;

  return largoDeTramo(coords) / recta;
}

/**
 * Desnivel POSITIVO ACUMULADO sobre el perfil, en metros.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * Esta es la métrica correcta, y la obvia es la equivocada.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Lo natural sería mirar la pendiente media entre las dos puntas: cota final
 * menos cota inicial, partido por el largo. Y miente. Medido sobre los 94
 * tramos largos de Madrid: 76 pasaban ese filtro con una pendiente neta de
 * entre -2% y +2%, pero **19 de ellos eran sube-y-baja** con los dos extremos
 * casualmente a la misma altura. Un tramo así no es llano: es un tobogán que
 * arruina una serie a ritmo constante.
 *
 * Por eso se suman TODAS las subidas del perfil. Es también el motivo de no
 * usar `add_edge_grades` de OSMnx tal cual: calcula justo la métrica engañosa.
 */
export function desnivelAcumuladoM(alturas: readonly number[]): number {
  let subida = 0;
  for (let i = 1; i < alturas.length; i++) {
    const salto = alturas[i] - alturas[i - 1];
    if (salto > 0) subida += salto;
  }
  return Math.round(subida);
}

/**
 * Desnivel por kilómetro: la cifra con la que se compara «llano» de verdad.
 * Por debajo de ~15 m/km un tramo se corre sin que el terreno mande.
 */
export function desnivelPorKm(desnivelM: number, largoM: number): number {
  if (largoM <= 0) return 0;
  return Math.round((desnivelM / largoM) * 1000 * 10) / 10;
}

/**
 * Pendiente media entre las puntas, en %. Se conserva porque es lo que el
 * atleta entiende de un vistazo —y lo que dan Strava y compañía—, pero NO se
 * usa para decidir si un tramo es llano. Para eso está `desnivelPorKm`.
 */
export function pendienteNetaPct(
  alturas: readonly number[],
  largoM: number,
): number {
  if (alturas.length < 2 || largoM <= 0) return 0;
  const salto = alturas[alturas.length - 1] - alturas[0];
  return Math.round((salto / largoM) * 100 * 10) / 10;
}

/**
 * Puntos cada `cadaM` metros a lo largo del tramo, para pedir su perfil de
 * alturas sin mandar los cientos de vértices que trae OSM.
 *
 * 25 m es el paso por defecto: el MDT05 del CNIG tiene celdas de 5 m, así que
 * más fino no añade información real y multiplica el tamaño de la petición.
 */
export function muestrear(coords: readonly Punto[], cadaM = 25): Punto[] {
  if (coords.length < 2) return [...coords];

  const salida: Punto[] = [coords[0]];
  let acumulado = 0;
  let siguienteHito = cadaM;

  for (let i = 1; i < coords.length; i++) {
    const tramo = distanciaHaversineM(coords[i - 1], coords[i]);
    // Se toma el vértice cuando ya se ha pasado el hito. No se interpola: un
    // vértice real del mapa es mejor punto de muestreo que uno inventado.
    while (acumulado + tramo >= siguienteHito) {
      salida.push(coords[i]);
      siguienteHito += cadaM;
    }
    acumulado += tramo;
  }

  const ultimo = coords[coords.length - 1];
  if (salida[salida.length - 1] !== ultimo) salida.push(ultimo);
  return salida;
}
