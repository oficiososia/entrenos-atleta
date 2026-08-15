import { describe, expect, it } from "vitest";

import type { Punto } from "@/lib/geo";

import {
  desnivelAcumuladoM,
  desnivelPorKm,
  largoDeTramo,
  muestrear,
  pendienteNetaPct,
  sinuosidad,
} from "./metricas";

/** Una recta hacia el este: n puntos separados ~85 m cada uno. */
function recta(n: number): Punto[] {
  return Array.from({ length: n }, (_, i) => ({ lat: 40.4169, lon: -3.7035 + i * 0.001 }));
}

describe("largoDeTramo", () => {
  it("suma la geometría, no la línea recta", () => {
    const l = largoDeTramo(recta(5));
    expect(l).toBeGreaterThan(330);
    expect(l).toBeLessThan(350);
  });

  it("un punto suelto no mide nada", () => {
    expect(largoDeTramo(recta(1))).toBe(0);
  });
});

describe("sinuosidad", () => {
  it("una recta vale 1", () => {
    expect(sinuosidad(recta(5))).toBeCloseTo(1, 2);
  });

  it("un rodeo vale más de 1", () => {
    // Sale, sube y vuelve a la misma longitud: el doble de camino.
    const zigzag: Punto[] = [
      { lat: 40.4169, lon: -3.7035 },
      { lat: 40.4179, lon: -3.7025 },
      { lat: 40.4169, lon: -3.7015 },
    ];
    expect(sinuosidad(zigzag)).toBeGreaterThan(1.2);
  });

  it("un bucle da Infinity, y quien filtre lo descarta solo", () => {
    const bucle = [...recta(4), { lat: 40.4169, lon: -3.7035 }];
    expect(sinuosidad(bucle)).toBe(Infinity);
  });
});

describe("desnivelAcumuladoM — la métrica que NO miente", () => {
  it("suma solo las subidas", () => {
    expect(desnivelAcumuladoM([100, 110, 105, 115])).toBe(20);
  });

  it("caza el sube-y-baja que la pendiente neta deja pasar", () => {
    // Los dos extremos a 100 m: pendiente neta 0%, «llano» de manual.
    const tobogan = [100, 120, 100, 120, 100];
    expect(pendienteNetaPct(tobogan, 1000)).toBe(0);
    // Pero son 40 m de subida en 1 km. Eso no es un llano, es un tobogán.
    expect(desnivelAcumuladoM(tobogan)).toBe(40);
    expect(desnivelPorKm(desnivelAcumuladoM(tobogan), 1000)).toBe(40);
  });

  it("un llano de verdad da casi cero", () => {
    expect(desnivelPorKm(desnivelAcumuladoM([100, 100.5, 101, 100.8]), 1000)).toBeLessThan(2);
  });

  it("una bajada continua no suma desnivel positivo", () => {
    expect(desnivelAcumuladoM([120, 110, 100])).toBe(0);
  });
});

describe("pendienteNetaPct", () => {
  it("sube 20 m en 1 km son 2%", () => {
    expect(pendienteNetaPct([100, 120], 1000)).toBe(2);
  });

  it("y bajar lo mismo, -2%", () => {
    expect(pendienteNetaPct([120, 100], 1000)).toBe(-2);
  });
});

describe("muestrear", () => {
  it("recorta la geometría al paso pedido", () => {
    // 20 puntos cada ~85 m = ~1.700 m. A 250 m salen ~8 muestras.
    const m = muestrear(recta(20), 250);
    expect(m.length).toBeLessThan(12);
    expect(m.length).toBeGreaterThan(4);
  });

  it("conserva el primer y el último punto", () => {
    const coords = recta(20);
    const m = muestrear(coords, 250);
    expect(m[0]).toEqual(coords[0]);
    expect(m.at(-1)).toEqual(coords.at(-1));
  });

  it("un tramo más corto que el paso se queda con sus dos puntas", () => {
    expect(muestrear(recta(2), 5000)).toHaveLength(2);
  });
});
