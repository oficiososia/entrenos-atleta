import { describe, expect, it } from "vitest";

import { COLOR_DEL_TRAZO, colorDelTrazo, trazoDelRecorrido } from "@/components/preparacion-carrera/grafica-del-ritmo";

import { COLORES_DE_POSITRON, encuadre, proyector, type BaseDelMapa } from "./base";
import { capasDelMapaVivo, puntosDelTrazo, rumboDelLienzo } from "./mapa-vivo";
import { planoParaPintar } from "./plano";
import type { LatLon } from "./trazado";

/*
 * EL MAPA INTERACTIVO DICE LO MISMO QUE EL DE LA GUÍA (6-dic): lo que el plano colocó en el lienzo,
 * devuelto a grados sin recalcular; y los tramos del ritmo con el color del PDF (4-dic: «la línea va
 * toda en negro»).
 */
/** Un bucle de ~4 km: 2 km al norte y vuelta 70 m al este. */
const IDA: LatLon[] = Array.from({ length: 21 }, (_, i) => [37.36 + i * 0.0009, -5.98]);
const BUCLE: LatLon[] = [...IDA, ...IDA.map(([la]) => [la, -5.9792] as LatLon).reverse()];
const base: BaseDelMapa = {
  ...encuadre(BUCLE, { ladoMinimoM: 1500 })!,
  zoom: 14,
  capas: { agua: "", verde: "", rios: "", tren: "", vias: { principal: "", secundaria: "", local: "" } },
  nombres: [],
  colores: COLORES_DE_POSITRON,
};
const plano = planoParaPintar({
  clave: "carrera",
  base,
  trazado: BUCLE,
  distancia_km: 4,
  vueltas: 1,
  triatlon: false,
  salida: null,
  meta: null,
  puestos: [
    { km: 1.5, clases: ["agua"] },
    { km: 3, clases: ["agua", "gel"] },
  ],
  lugares: [],
  trazado_de_osm: false,
});

describe("capasDelMapaVivo: lo del plano, en grados", () => {
  it("la línea, las flechas, los hitos, los puestos y la salida y la meta caen donde los puso el plano", () => {
    const c = capasDelMapaVivo(plano)!;
    const ida = proyector(base);
    const enElLienzo = (q: number[]) => ida([q[1]!, q[0]!]);
    const cerca = (a: readonly [number, number], b: readonly [number, number]) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.01);
    // La línea: la del plano (con las pasadas desplazadas), punto a punto.
    const linea = puntosDelTrazo(plano.linea!);
    const coords = c.linea.features[0]!.geometry.coordinates;
    expect(coords).toHaveLength(linea.length);
    coords.forEach((q, i) => cerca(enElLienzo(q), linea[i]!));
    expect(c.flechas.features.length).toBeGreaterThan(0);
    c.flechas.features.forEach((f, i) => cerca(enElLienzo(f.geometry.coordinates), [plano.flechas[i]!.x, plano.flechas[i]!.y]));
    expect(c.hitos.features.map((f) => f.properties!.km)).toEqual(plano.hitos.map((h) => h.km));
    c.puestos.features.forEach((f, i) => cerca(enElLienzo(f.geometry.coordinates), [plano.puestos[i]!.x, plano.puestos[i]!.y]));
    // Cada etiqueta, en el centro de su caja del plano, y su raya, de su punto a ella.
    const etiquetas = c.etiquetas.features.map((f) => f.properties!);
    expect(etiquetas.map((e) => (e.que === "puesto" ? e.km : e.etiqueta))).toEqual([...plano.puestos.map((q) => q.km), ...plano.extremos.map((e) => e.etiqueta)]);
    const q0 = plano.puestos[0]!;
    cerca(enElLienzo(c.etiquetas.features[0]!.geometry.coordinates), [q0.caja.x + q0.caja.ancho / 2, q0.caja.y + q0.caja.alto / 2]);
    cerca(enElLienzo(c.rayas.features[0]!.geometry.coordinates[0]!), [q0.x, q0.y]);
    expect(c.rayas.features).toHaveLength(plano.puestos.length + plano.extremos.length);
    // El encuadre: la vista del plano (lo pintado y su margen) contiene toda la línea.
    const [[o, s], [e, n]] = c.encuadre;
    for (const [lon, lat] of coords) {
      expect(lon).toBeGreaterThanOrEqual(o);
      expect(lon).toBeLessThanOrEqual(e);
      expect(lat).toBeGreaterThanOrEqual(s);
      expect(lat).toBeLessThanOrEqual(n);
    }
  });

  it("el rumbo del lienzo: el norte arriba, en el sentido de las agujas", () => {
    expect(rumboDelLienzo(0, -1)).toBeCloseTo(0);
    expect(rumboDelLienzo(1, 0)).toBeCloseTo(90);
    expect(rumboDelLienzo(0, 1)).toBeCloseTo(180);
  });

  it("sin trazado, nada", () => {
    expect(capasDelMapaVivo({ ...plano, linea: null })).toBeNull();
  });
});

describe("capasDelMapaVivo: los tramos con su viento", () => {
  const vientos = ["lado", "cara", "favor", null] as const;
  const tramos = vientos.map((v, i) => ({ desde_km: i, hasta_km: i + 1, tipo: "llano" as const, viento: v }));

  it("en un llano con viento, cada trozo lleva su viento (flojo sin dato) y el color del PDF", () => {
    const capas = capasDelMapaVivo(plano, tramos)!;
    expect(capas.tramos.features.map((f) => f.properties!.viento)).toEqual(["lado", "cara", "favor", "flojo"]);
    expect(trazoDelRecorrido(tramos)).toBe("viento");
    expect(capas.tramos.features.map((f) => COLOR_DEL_TRAZO.viento[f.properties!.viento as "lado"])).toEqual(tramos.map((t) => colorDelTrazo(t, "viento")));
  });

  it("sin tramos, o con vueltas, ninguno", () => {
    expect(capasDelMapaVivo(plano, [])!.tramos.features).toHaveLength(0);
    expect(capasDelMapaVivo({ ...plano, vueltas: 2 }, tramos)!.tramos.features).toHaveLength(0);
  });
});
