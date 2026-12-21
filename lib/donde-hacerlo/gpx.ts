/**
 * EL GPX DE «DÓNDE HACERLO»: la ruta entera (calentamiento, serie y vuelta a
 * la calma) en UN track de un solo tramo, que es lo que Garmin, Coros,
 * Suunto, Polar y Wahoo importan sin problemas como recorrido, y dos puntos de
 * paso (`<wpt>`) donde empieza y acaba la serie, que los relojes enseñan como
 * avisos en el recorrido. Sin tiempos: es un camino por hacer.
 *
 * Se genera en el navegador con lo que ya está en pantalla.
 *
 * PURO, con su test al lado.
 */
import { unirTrozos, type PuntoConAltura } from "./linea";

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const ele = (p: PuntoConAltura) => (p.ele != null && Number.isFinite(p.ele) ? `<ele>${Math.round(p.ele * 10) / 10}</ele>` : "");
const coords = (p: PuntoConAltura) => `lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"`;

export interface PartesDeLaRuta<T extends PuntoConAltura = PuntoConAltura> {
  calentamiento: readonly T[];
  serie: readonly T[];
  vuelta: readonly T[];
}

export function gpxDeDondeHacerlo(nombre: string, partes: PartesDeLaRuta): string {
  const titulo = escapar(nombre.trim() || "Dónde hacerlo");
  const todo = unirTrozos([partes.calentamiento, partes.serie, partes.vuelta]);
  const avisos: string[] = [];
  const inicio = partes.serie[0];
  const fin = partes.serie[partes.serie.length - 1];
  if (inicio) avisos.push(`  <wpt ${coords(inicio)}>${ele(inicio)}<name>Empieza la serie</name><sym>Flag, Green</sym></wpt>`);
  if (fin && partes.serie.length > 1) avisos.push(`  <wpt ${coords(fin)}>${ele(fin)}<name>Acaba la serie</name><sym>Flag, Red</sym></wpt>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Nexo" xmlns="http://www.topografix.com/GPX/1/1">',
    `  <metadata><name>${titulo}</name></metadata>`,
    ...avisos,
    "  <trk>",
    `    <name>${titulo}</name>`,
    "    <trkseg>",
    ...todo.map((p) => `      <trkpt ${coords(p)}>${ele(p)}</trkpt>`),
    "    </trkseg>",
    "  </trk>",
    "</gpx>",
    "",
  ].join("\n");
}
