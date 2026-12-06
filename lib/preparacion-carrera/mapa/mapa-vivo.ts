/**
 * LO QUE PINTA EL MAPA INTERACTIVO DEL RECORRIDO en la web de Nexo (encargo del dueño, 4-dic:
 * «arrastrar, zoom con los dedos y los botones +/−»; 6-dic: que se lea como el de la guía). Lo pinta
 * `components/preparacion-carrera/mapa-vivo-del-recorrido.tsx` con `MapaBase` (MapLibre + OpenFreeMap);
 * el PDF y la guía siguen con el SVG (`mapa-de-la-carrera.tsx`).
 *
 * NADA SE RECALCULA: lo que el plano ya colocó en el lienzo (`plano.ts`: la línea con las pasadas
 * repetidas desplazadas, las flechas del sentido, los hitos de km, los puestos con su km, la salida y la
 * meta, y la VISTA, todo lo pintado con margen) se devuelve a coordenadas con la inversa de su
 * proyección (`desproyector`). Las etiquetas (el km del hito, la gota y el km del puesto, SALIDA y META),
 * en el centro de la caja que les dio el plano, unidas a su punto por su raya como en el papel: al
 * encuadre inicial se ven como allí, sin pisarse; al acercar se separan y la raya dice de quién son.
 *
 * Con el plan de ritmo (UNA vuelta), además, los TRAMOS en la línea de coordenadas (`plano.geo`, sin
 * desplazar): una banda de su color bajo la línea (la regla del PDF, `colorDelTrazo`) que se toca para
 * ver el ritmo del tramo. Puro.
 */
import type { FeatureCollection, LineString, Point } from "geojson";

import type { CajaDelMapa } from "@/lib/mapa/geometria";

import { desproyector } from "./base";
import type { CajaDeEtiqueta, PlanoParaPintar } from "./plano";
import { acumulado, type LatLon } from "./trazado";

/** Lo mínimo del plan de ritmo que hace falta (los tramos de `PlanDeRitmo`). */
export interface TramoDelMapaVivo {
  desde_km: number;
  hasta_km: number;
  tipo: "subida" | "bajada" | "llano";
  viento: "cara" | "favor" | "lado" | "flojo" | null;
}

export interface CapasDelMapaVivo {
  /** La vista del plano (todo lo pintado, con margen), en grados: el encuadre inicial. */
  encuadre: CajaDelMapa;
  /** La línea del plano (las pasadas repetidas, desplazadas), en una pieza: el degradado va por lo recorrido. */
  linea: FeatureCollection<LineString>;
  /** Un trozo por tramo del ritmo (`i`, `tipo`, `viento`: flojo sin dato); vacío sin tramos. */
  tramos: FeatureCollection<LineString, { i: number; tipo: string; viento: string }>;
  /** Las flechas del sentido de la marcha (`rumbo` en grados, 0 = norte; `tono`: clara u oscura). */
  flechas: FeatureCollection<Point, { rumbo: number; tono: "clara" | "oscura" }>;
  /** Las muescas de los hitos (`rumbo`: el de la marcha; `tono`, uno: la figura de la muesca). */
  muescas: FeatureCollection<Point, { rumbo: number; tono: "muesca" }>;
  /** El número de cada hito, en su caja del plano. */
  hitos: FeatureCollection<Point, { km: number }>;
  /** Los puestos: su punto en la línea (`color`, su clase). */
  puestos: FeatureCollection<Point, { color: string }>;
  /** La salida y la meta: su punto (`tono`). */
  extremos: FeatureCollection<Point, { tono: "salida" | "meta" | "juntos" }>;
  /** Las etiquetas de los puestos (la gota y el km) y de la salida y la meta, en su caja del plano. */
  etiquetas: FeatureCollection<Point, { que: "puesto"; color: string; km: string } | { que: "extremo"; etiqueta: string; tono: "salida" | "meta" | "juntos" }>;
  /** La raya de cada etiqueta a su punto (`color`: el de su puesto, o la tinta o el latón de la salida y la meta). */
  rayas: FeatureCollection<LineString, { que: "puesto" | "extremo"; color: string }>;
}

const aLonLat = (q: LatLon): [number, number] => [q[1], q[0]];
function coleccion<G extends LineString | Point, P>(features: Array<{ geometry: G; properties: P }>): FeatureCollection<G, P> {
  return { type: "FeatureCollection", features: features.map((f) => ({ type: "Feature", ...f })) };
}

/** El rumbo de una dirección del lienzo (y hacia abajo, el norte arriba): grados desde el norte, en el sentido de las agujas. */
export const rumboDelLienzo = (dx: number, dy: number) => ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;

/** Un trazo SVG del plano («M x yL x y…») → sus puntos del lienzo. */
export function puntosDelTrazo(d: string): Array<[number, number]> {
  return [...d.matchAll(/[ML]\s*(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
}

/** El centro de una caja del lienzo. */
const centro = (c: CajaDeEtiqueta): [number, number] => [c.x + c.ancho / 2, c.y + c.alto / 2];

type PlanoDelMapaVivo = Pick<PlanoParaPintar, "geo" | "vueltas" | "clave" | "base" | "linea" | "flechas" | "hitos" | "puestos" | "extremos" | "vista">;

export function capasDelMapaVivo(plano: PlanoDelMapaVivo, tramos: readonly TramoDelMapaVivo[] = []): CapasDelMapaVivo | null {
  if (!plano.linea) return null;
  const aGeo = desproyector(plano.base);
  const geo = (x: number, y: number) => aLonLat(aGeo(x, y));
  const linea = puntosDelTrazo(plano.linea).map(([x, y]) => geo(x, y));
  if (linea.length < 2) return null;

  const v = plano.vista;
  const [no, se] = [aGeo(v.x, v.y), aGeo(v.x + v.ancho, v.y + v.alto)];
  const encuadre: CajaDelMapa = [
    [no[1], se[0]],
    [se[1], no[0]],
  ];
  const punto = (x: number, y: number) => ({ type: "Point" as const, coordinates: geo(x, y) });
  const raya = (x: number, y: number, c: CajaDeEtiqueta) => ({ type: "LineString" as const, coordinates: [geo(x, y), geo(...centro(c))] });

  return {
    encuadre,
    linea: coleccion([{ geometry: { type: "LineString", coordinates: linea }, properties: {} }]),
    tramos: coleccion(lineasDeLosTramos(plano, tramos)),
    flechas: coleccion(plano.flechas.map((f) => ({ geometry: punto(f.x, f.y), properties: { rumbo: rumboDelLienzo(f.dx, f.dy), tono: f.clara ? ("clara" as const) : ("oscura" as const) } }))),
    muescas: coleccion(plano.hitos.map((h) => ({ geometry: punto(h.x, h.y), properties: { rumbo: rumboDelLienzo(h.dx, h.dy), tono: "muesca" as const } }))),
    hitos: coleccion(plano.hitos.map((h) => ({ geometry: punto(...centro(h.caja)), properties: { km: h.km } }))),
    puestos: coleccion(plano.puestos.map((q) => ({ geometry: punto(q.x, q.y), properties: { color: q.color } }))),
    extremos: coleccion(plano.extremos.map((e) => ({ geometry: punto(e.x, e.y), properties: { tono: e.tono } }))),
    etiquetas: coleccion<Point, CapasDelMapaVivo["etiquetas"]["features"][number]["properties"]>([
      ...plano.puestos.map((q) => ({ geometry: punto(...centro(q.caja)), properties: { que: "puesto" as const, color: q.color, km: q.km } })),
      ...plano.extremos.map((e) => ({ geometry: punto(...centro(e.caja)), properties: { que: "extremo" as const, etiqueta: e.etiqueta, tono: e.tono } })),
    ]),
    rayas: coleccion<LineString, CapasDelMapaVivo["rayas"]["features"][number]["properties"]>([
      ...plano.puestos.map((q) => ({ geometry: raya(q.x, q.y, q.caja), properties: { que: "puesto" as const, color: q.color } })),
      ...plano.extremos.map((e) => ({ geometry: raya(e.x, e.y, e.caja), properties: { que: "extremo" as const, color: e.tono } })),
    ]),
  };
}

/** Los tramos del ritmo en la línea de coordenadas (sin desplazar): un trozo por tramo, solo con UNA vuelta. */
function lineasDeLosTramos(plano: Pick<PlanoParaPintar, "geo" | "vueltas" | "clave">, tramos: readonly TramoDelMapaVivo[]) {
  const g = plano.geo;
  const t = g?.trazado;
  if (!g || !t || t.length < 2 || tramos.length === 0 || plano.clave !== "carrera" || Math.max(1, plano.vueltas ?? 1) !== 1) return [];
  const acum = acumulado(t);
  const largo = acum.at(-1)!;
  const kmDeLaVuelta = g.distancia_km > 0 ? g.distancia_km : largo / 1000;
  // Un km → su sitio en la línea (proporcional a lo recorrido) y el índice del tramo de la línea.
  const enElKm = (km: number) => {
    const m = Math.max(0, Math.min(largo, (km / kmDeLaVuelta) * largo));
    let j = acum.findIndex((a) => a >= m);
    if (j <= 0) j = 1;
    const [a, b] = [t[j - 1]!, t[j]!];
    const f = acum[j]! === acum[j - 1]! ? 0 : (m - acum[j - 1]!) / (acum[j]! - acum[j - 1]!);
    return { punto: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] as LatLon, j, m };
  };
  return tramos.flatMap((tr, i) => {
    const [a, b] = [enElKm(tr.desde_km), enElKm(tr.hasta_km)];
    if (!(b.m > a.m)) return [];
    const medio = t.slice(a.j, b.j).filter((_, k) => acum[a.j + k]! > a.m && acum[a.j + k]! < b.m);
    const coords = [a.punto, ...medio, b.punto].map(aLonLat);
    return [{ geometry: { type: "LineString" as const, coordinates: coords }, properties: { i, tipo: tr.tipo, viento: tr.viento ?? "flojo" } }];
  });
}
