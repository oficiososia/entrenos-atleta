/**
 * Geometría de andar por casa: lo mínimo para ordenar cosas por cercanía.
 *
 * Vive suelto y no dentro de un dominio porque ya lo usan dos —instalaciones
 * (piscinas cerca) y rutas (tramos cerca)— y nació dentro del cliente de
 * Overpass, donde no pintaba nada.
 *
 * Si algún día hace falta geometría de verdad (buffers, intersecciones,
 * índices espaciales), eso NO se escribe aquí: eso es PostGIS.
 */

const RADIO_TIERRA_M = 6_371_000;

export type Punto = { lat: number; lon: number };

/**
 * Distancia en línea recta entre dos puntos, en metros.
 *
 * NO es distancia de camino: dos puntos separados por un río están «cerca» y
 * a media hora andando. Quien lo pinte tiene que decir «en línea recta».
 */
export function distanciaHaversineM(a: Punto, b: Punto): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * RADIO_TIERRA_M * Math.asin(Math.sqrt(s)));
}

/**
 * Caja que envuelve un radio alrededor de un punto, para las APIs que piden
 * `bounds` en vez de centro y radio (Strava `segments/explore`, por ejemplo).
 *
 * Un grado de latitud son ~111 km en cualquier sitio; uno de longitud se
 * encoge con el coseno de la latitud, y por eso no se puede usar el mismo
 * número para los dos: en Madrid un grado de longitud son ~85 km, y tratarlo
 * como 111 daría una caja un 30% más estrecha de lo pedido.
 */
export function cajaAlrededor(
  centro: Punto,
  radioM: number,
): { sw: Punto; ne: Punto } {
  const gradosLat = radioM / 111_320;
  const cosLat = Math.cos((centro.lat * Math.PI) / 180);
  // El clamp evita dividir por ~0 cerca de los polos.
  const gradosLon = radioM / (111_320 * Math.max(cosLat, 0.01));

  return {
    sw: { lat: centro.lat - gradosLat, lon: centro.lon - gradosLon },
    ne: { lat: centro.lat + gradosLat, lon: centro.lon + gradosLon },
  };
}
