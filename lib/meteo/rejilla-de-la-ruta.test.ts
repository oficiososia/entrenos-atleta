import { describe, expect, it } from "vitest";

import type { PuntoDeRuta } from "@/lib/rutas/gpx";
import type { TramoDeRuta } from "@/lib/rutas/paso-por-la-ruta";

import type { FranjaHoraria } from "./prevision-del-dia";
import {
  franjaEn,
  franjasDeLosTramos,
  indexar,
  puntoMasCercano,
  recortarPrevision,
  rejillaDeLaRuta,
  vientoDeLaPrevision,
  type PrevisionDeLaRuta,
} from "./rejilla-de-la-ruta";

const GRADO = 111_195;
const recta = (km: number): PuntoDeRuta[] =>
  Array.from({ length: km + 1 }, (_, i) => ({ lat: 40 + (i * 1000) / GRADO, lon: -3.7, ele: 600 }));

function franja(inicioUtc: string, cambios: Partial<FranjaHoraria> = {}): FranjaHoraria {
  return {
    inicioUtc,
    horaLocal: 9,
    temperaturaC: 12,
    vientoKmh: 20,
    vientoDirGrados: 0,
    rachaKmh: null,
    probLluviaPct: 0,
    lluviaMm: 0,
    codigoTiempo: 1,
    deDia: true,
    ...cambios,
  };
}

describe("rejillaDeLaRuta", () => {
  it("un punto cada 5 km, con la salida y la llegada", () => {
    const r = rejillaDeLaRuta(recta(30));
    expect(r).toHaveLength(7);
    expect(r[0].lat).toBeCloseTo(40, 6);
    expect(r[1].lat).toBeCloseTo(40 + 5000 / GRADO, 4);
    expect(r.at(-1)!.lat).toBeCloseTo(40 + 30_000 / GRADO, 6);
  });

  it("una ruta muy larga no pasa de 40 puntos", () => {
    expect(rejillaDeLaRuta(recta(400))).toHaveLength(40);
  });

  it("una ruta corta: la salida y la llegada", () => {
    expect(rejillaDeLaRuta(recta(2))).toHaveLength(2);
  });
});

describe("buscar en la previsión", () => {
  const rejilla = [
    { lat: 40, lon: -3.7 },
    { lat: 40.1, lon: -3.7 },
  ];
  const prevision: PrevisionDeLaRuta = {
    rejilla,
    franjas: [
      [franja("2026-11-20T08:00:00.000Z", { temperaturaC: 5 }), franja("2026-11-20T09:00:00.000Z", { temperaturaC: 7 })],
      [franja("2026-11-20T08:00:00.000Z", { temperaturaC: 3, vientoDirGrados: 180 })],
    ],
  };
  const p = indexar(prevision);

  it("el punto más cercano", () => {
    expect(puntoMasCercano(rejilla, 40.02, -3.69)).toBe(0);
    expect(puntoMasCercano(rejilla, 40.08, -3.71)).toBe(1);
  });

  it("la franja del punto más cercano que contiene el instante; fuera, nada", () => {
    expect(franjaEn(p, 40.01, -3.7, Date.parse("2026-11-20T09:30:00Z"))?.temperaturaC).toBe(7);
    expect(franjaEn(p, 40.09, -3.7, Date.parse("2026-11-20T08:59:59Z"))?.temperaturaC).toBe(3);
    expect(franjaEn(p, 40.09, -3.7, Date.parse("2026-11-20T09:10:00Z"))).toBeNull();
  });

  it("cada tramo, la del punto más cercano a su medio a la hora en que pasa", () => {
    const tramo = (lat: number, medioS: number) => ({ medio: { lat, lon: -3.7 }, medioS }) as TramoDeRuta;
    const salida = Date.parse("2026-11-20T08:00:00Z");
    const fs = franjasDeLosTramos([tramo(40, 600), tramo(40.1, 1200), tramo(40, 4000)], salida, p);
    expect(fs.map((f) => f?.temperaturaC ?? null)).toEqual([5, 3, 7]);
  });

  it("el viento del camino, a la hora de cada paso", () => {
    const viento = vientoDeLaPrevision(p, Date.parse("2026-11-20T08:00:00Z"));
    expect(viento(40.1, -3.7, 60)).toEqual({ kmh: 20, dirGrados: 180 });
    expect(viento(40.1, -3.7, 3700)).toBeNull();
  });
});

describe("recortarPrevision", () => {
  it("de las 4:00 del día a las 14:00 del siguiente (Madrid)", () => {
    const horas = Array.from({ length: 60 }, (_, i) => new Date(Date.parse("2026-11-19T23:00:00Z") + i * 3_600_000).toISOString());
    const r = recortarPrevision({ rejilla: [{ lat: 40, lon: -3.7 }], franjas: [horas.map((h) => franja(h))] }, "2026-11-20");
    // 4:00 de Madrid en noviembre = 3:00 UTC; 14:00 del 21 = 13:00 UTC.
    expect(r.franjas[0][0].inicioUtc).toBe("2026-11-20T03:00:00.000Z");
    expect(r.franjas[0].at(-1)!.inicioUtc).toBe("2026-11-21T12:00:00.000Z");
    expect(r.franjas[0]).toHaveLength(34);
  });
});
