/**
 * LO QUE PINTA EL MAPA INTERACTIVO DEL RECORRIDO en la web de Nexo (encargo del dueño, 4-dic:
 * «arrastrar, zoom con los dedos y los botones +/−», y «los tramos del ritmo en el mapa»). Lo pinta
 * `components/preparacion-carrera/mapa-vivo-del-recorrido.tsx` con `MapaBase` (MapLibre + OpenFreeMap);
 * el PDF y la guía siguen con el SVG (`mapa-de-la-carrera.tsx`).
 *
 * De `PlanoParaPintar.geo` (las coordenadas de la línea, la salida, la meta y los puestos) y del plan
 * de ritmo saca, en GeoJSON: la línea partida en los MISMOS km que la gráfica y el mapa del PDF (un
 * trozo por tramo, con su `tipo` y su `viento`: el color, la MISMA regla que el PDF, `colorDelTrazo`
 * de `grafica-del-ritmo.tsx`: con viento que marque, el viento; si no, la pendiente), una flecha de viento
 * por tramo (su `tono`, cara · favor · lado, el de `COLOR_DEL_VIENTO`; su `rumbo`, el de la marcha:
 * a favor empuja, de cara viene de frente, de lado cruza), los puestos (su clase, la de la gráfica) y
 * la salida y la meta. Solo con UNA vuelta se parte por tramos (con varias los trozos se pisan: la
 * línea va entera, como en `capaDelRitmo`). Puro.
 */
import type { Feature, FeatureCollection, LineString, Point } from "geojson";

import type { CajaDelMapa } from "@/lib/mapa/geometria";

import type { PlanoParaPintar } from "./plano";
import { acumulado, type LatLon } from "./trazado";

/** Lo mínimo del plan de ritmo que hace falta (los tramos de `PlanDeRitmo`). */
export interface TramoDelMapaVivo {
  desde_km: number;
  hasta_km: number;
  tipo: "subida" | "bajada" | "llano";
  viento: "cara" | "favor" | "lado" | "flojo" | null;
}

export interface CapasDelMapaVivo {
  encuadre: CajaDelMapa;
  /** Un trozo por tramo (`i`, `tipo`, `viento`: flojo sin dato), o la línea entera (`i` = -1, `tipo` llano, `viento` flojo) sin tramos. */
  linea: FeatureCollection<LineString, { i: number; tipo: string; viento: string }>;
  /** Una flecha por tramo con viento que marca (`rumbo` en grados, 0 = norte; `tono`). */
  vientos: FeatureCollection<Point, { i: number; rumbo: number; tono: string }>;
  puestos: FeatureCollection<Point, { km: number; clase: string }>;
  extremos: FeatureCollection<Point, { que: "salida" | "meta" }>;
}

const aLonLat = (q: LatLon): [number, number] => [q[1], q[0]];

/** El rumbo de a hacia b (grados, 0 = norte, en el sentido de las agujas). */
function rumbo(a: LatLon, b: LatLon): number {
  const rad = Math.PI / 180;
  const y = Math.sin((b[1] - a[1]) * rad) * Math.cos(b[0] * rad);
  const x = Math.cos(a[0] * rad) * Math.sin(b[0] * rad) - Math.sin(a[0] * rad) * Math.cos(b[0] * rad) * Math.cos((b[1] - a[1]) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

/** Lo que gira la flecha sobre el sentido de la marcha: a favor, con él; de cara, contra él; de lado, cruzado. */
const GIRO_DEL_VIENTO: Record<"cara" | "favor" | "lado", number> = { favor: 0, cara: 180, lado: 90 };

export function capasDelMapaVivo(plano: Pick<PlanoParaPintar, "geo" | "vueltas" | "clave">, tramos: readonly TramoDelMapaVivo[] = []): CapasDelMapaVivo | null {
  const g = plano.geo;
  const t = g?.trazado;
  if (!g || !t || t.length < 2) return null;
  const acum = acumulado(t);
  const largo = acum.at(-1)!;
  const vueltas = Math.max(1, plano.vueltas ?? 1);
  const kmDeLaVuelta = g.distancia_km > 0 ? g.distancia_km / vueltas : largo / 1000;
  // Un km de la vuelta → su sitio en la línea (proporcional a lo recorrido) y el índice del tramo de la línea.
  const enElKm = (km: number) => {
    const m = Math.max(0, Math.min(largo, (km / kmDeLaVuelta) * largo));
    let j = acum.findIndex((a) => a >= m);
    if (j <= 0) j = 1;
    const a = t[j - 1]!;
    const b = t[j]!;
    const f = acum[j]! === acum[j - 1]! ? 0 : (m - acum[j - 1]!) / (acum[j]! - acum[j - 1]!);
    return { punto: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] as LatLon, j, m, a, b };
  };

  const porTramos = vueltas === 1 && tramos.length > 0 && plano.clave === "carrera";
  const linea: CapasDelMapaVivo["linea"] = { type: "FeatureCollection", features: [] };
  const vientos: CapasDelMapaVivo["vientos"] = { type: "FeatureCollection", features: [] };
  if (porTramos) {
    tramos.forEach((tr, i) => {
      const a = enElKm(tr.desde_km);
      const b = enElKm(tr.hasta_km);
      const medio = t.slice(a.j, b.j).filter((_, k) => acum[a.j + k]! > a.m && acum[a.j + k]! < b.m);
      const coords = [a.punto, ...medio, b.punto].map(aLonLat);
      if (coords.length >= 2) linea.features.push({ type: "Feature", properties: { i, tipo: tr.tipo, viento: tr.viento ?? "flojo" }, geometry: { type: "LineString", coordinates: coords } });
      if (tr.viento && tr.viento !== "flojo") {
        const c = enElKm((tr.desde_km + tr.hasta_km) / 2);
        vientos.features.push({ type: "Feature", properties: { i, tono: tr.viento, rumbo: (rumbo(c.a, c.b) + GIRO_DEL_VIENTO[tr.viento]) % 360 }, geometry: { type: "Point", coordinates: aLonLat(c.punto) } });
      }
    });
  } else {
    linea.features.push({ type: "Feature", properties: { i: -1, tipo: "llano", viento: "flojo" }, geometry: { type: "LineString", coordinates: t.map(aLonLat) } });
  }

  const puestos: CapasDelMapaVivo["puestos"] = {
    type: "FeatureCollection",
    features: g.puestos
      .filter((q) => q.km >= 0 && q.km <= g.distancia_km + 1e-9)
      .map((q) => {
        const k = vueltas > 1 ? q.km % kmDeLaVuelta : q.km;
        const clase = q.clases.includes("gel") ? "gel" : q.clases.includes("solido") ? "solido" : "agua";
        return { type: "Feature", properties: { km: q.km, clase }, geometry: { type: "Point", coordinates: aLonLat(enElKm(k).punto) } } as Feature<Point, { km: number; clase: string }>;
      }),
  };

  const salida = g.salida ? ([g.salida.lat, g.salida.lon] as LatLon) : t[0]!;
  const meta = g.meta ? ([g.meta.lat, g.meta.lon] as LatLon) : t.at(-1)!;
  const extremos: CapasDelMapaVivo["extremos"] = {
    type: "FeatureCollection",
    features: [
      { type: "Feature", properties: { que: "salida" }, geometry: { type: "Point", coordinates: aLonLat(salida) } },
      { type: "Feature", properties: { que: "meta" }, geometry: { type: "Point", coordinates: aLonLat(meta) } },
    ],
  };

  const lats = t.map((q) => q[0]);
  const lons = t.map((q) => q[1]);
  const encuadre: CajaDelMapa = [
    [Math.min(...lons), Math.min(...lats)],
    [Math.max(...lons), Math.max(...lats)],
  ];
  return { encuadre, linea, vientos, puestos, extremos };
}
