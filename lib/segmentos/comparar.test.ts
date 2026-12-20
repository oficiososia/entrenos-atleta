import { describe, expect, it } from "vitest";

import type { TrazaResumida } from "@/lib/actividades/traza-resumida";

import { compararPasos, cortesDelPaso, cuantosTramos, distanciaAlTiempo } from "./comparar";

/** Una traza inventada: un vértice cada 10 s, con la velocidad (m/s) de cada tramo de 10 s. */
function traza(velocidades: number[]): TrazaResumida {
  const t_s = [0];
  const d_m = [0];
  for (const v of velocidades) {
    t_s.push(t_s.at(-1)! + 10);
    d_m.push(d_m.at(-1)! + v * 10);
  }
  return { version: 1, polilinea: "", t_s, d_m, mov_s: [...t_s], caja: [0, 0, 0, 0] };
}

describe("cuantosTramos", () => {
  it("unos 1 km, de 4 a 10", () => {
    expect(cuantosTramos(400)).toBe(4);
    expect(cuantosTramos(6_900)).toBe(7);
    expect(cuantosTramos(20_000)).toBe(10);
  });
});

describe("distanciaAlTiempo", () => {
  it("interpola entre vértices y se queda en los extremos", () => {
    const t = traza([5, 5, 10]);
    expect(distanciaAlTiempo(t, 5)).toBe(25);
    expect(distanciaAlTiempo(t, 25)).toBe(150);
    expect(distanciaAlTiempo(t, -3)).toBe(0);
    expect(distanciaAlTiempo(t, 999)).toBe(200);
  });
});

describe("cortesDelPaso", () => {
  it("el reloj en cada corte, desde la puerta de salida", () => {
    // 10 s parado antes del segmento (0 m/s), luego 400 m a 5 m/s.
    const t = traza([0, 5, 5, 5, 5, 5, 5, 5, 5, 5]);
    expect(cortesDelPaso(t, { t_inicio_s: 10, distancia_m: 400 }, 4)).toEqual([10, 30, 50, 70, 90]);
  });
  it("un paso que se sale de la traza no se parte", () => {
    expect(cortesDelPaso(traza([5, 5]), { t_inicio_s: 0, distancia_m: 0 }, 4)).toBeNull();
  });
});

describe("compararPasos", () => {
  it("dónde se gana y se pierde, tramo a tramo, con lo acumulado", () => {
    // A: 400 m a 5 m/s todo (80 s). B: la primera mitad a 10 m/s (20 s), la segunda a 4 m/s (50 s).
    const a = traza(Array(10).fill(5));
    const b = traza([10, 10, 4, 4, 4, 4, 4, 4, 4, 4]);
    const tramos = compararPasos(a, { t_inicio_s: 0, distancia_m: 400 }, b, { t_inicio_s: 0, distancia_m: 400 }, 400, 2);
    expect(tramos).toEqual([
      { desdeM: 0, hastaM: 200, aS: 40, bS: 20, acumuladoS: -20 },
      { desdeM: 200, hastaM: 400, aS: 40, bS: 50, acumuladoS: -10 },
    ]);
  });
  it("cada paso sobre su propia distancia: un reloj que mide de más parte en los mismos sitios", () => {
    const a = traza(Array(10).fill(5)); // 400 m en 80 s
    const b = traza(Array(10).fill(5.5)); // mide 440 m en el mismo tiempo
    const tramos = compararPasos(a, { t_inicio_s: 0, distancia_m: 400 }, b, { t_inicio_s: 0, distancia_m: 440 }, 400, 4)!;
    expect(tramos.map((x) => x.bS - x.aS)).toEqual([0, 0, 0, 0]);
  });
});
