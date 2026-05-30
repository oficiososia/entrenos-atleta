/**
 * Decodificador del formato encoded polyline de Google que usa Strava
 * para devolver el trazado de la actividad (map.summary_polyline).
 * Sin dependencias.
 */

export type LatLng = [number, number];

export function decodePolyline(encoded: string): LatLng[] {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const points: LatLng[] = [];

  while (index < encoded.length) {
    let b: number;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    points.push([lat * 1e-5, lng * 1e-5]);
  }

  return points;
}

/**
 * Proyecta una lista de [lat, lng] a coordenadas SVG dentro de un viewBox
 * width x height, manteniendo aspect ratio. Usa proyección equirectangular
 * simple (suficiente para mostrar la ruta de un entreno).
 */
export function projectToSvg(
  points: LatLng[],
  width: number,
  height: number,
  padding = 4,
): string {
  if (points.length === 0) return "";
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const [la, ln] of points) {
    if (la < minLat) minLat = la;
    if (la > maxLat) maxLat = la;
    if (ln < minLng) minLng = ln;
    if (ln > maxLng) maxLng = ln;
  }
  // Compensa el achatamiento longitudinal multiplicando por cos(lat media).
  const meanLat = (minLat + maxLat) / 2;
  const lngScale = Math.cos((meanLat * Math.PI) / 180);
  const spanLat = Math.max(maxLat - minLat, 1e-6);
  const spanLng = Math.max((maxLng - minLng) * lngScale, 1e-6);

  const innerW = width - padding * 2;
  const innerH = height - padding * 2;
  const k = Math.min(innerW / spanLng, innerH / spanLat);
  const ox = padding + (innerW - spanLng * k) / 2;
  const oy = padding + (innerH - spanLat * k) / 2;

  return points
    .map(([la, ln], i) => {
      const x = ox + (ln - minLng) * lngScale * k;
      const y = oy + (maxLat - la) * k; // invertimos Y (norte arriba)
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}
