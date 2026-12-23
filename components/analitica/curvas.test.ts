import { describe, expect, it } from "vitest";

import { curvaDePotencia, curvaDeRitmo, dibujarCurva, nombreDeZona, pctSuave } from "./curvas";

const mmp = (duration_s: number, max_watts: number) => ({
  duration_s,
  max_watts,
  achieved_in_activity_id: null,
  achieved_at: null,
  degraded: false,
});

describe("las curvas de Analítica", () => {
  it("la de potencia deja fuera las duraciones sin marca y va de corto a largo", () => {
    const c = curvaDePotencia({ puntos: [mmp(300, 280), mmp(5, 900), mmp(3600, 0)], salidas: 3, conPotencia: 2, primera: null });
    expect(c).toEqual([
      { x: 5, y: 900 },
      { x: 300, y: 280 },
    ]);
  });

  it("la de ritmo pasa el tiempo de cada distancia a segundos por km", () => {
    const c = curvaDeRitmo({
      puntos: [
        { distancia_m: 5000, segundos: 1308, actividad_id: null, dia: null },
        { distancia_m: 42195, segundos: null, actividad_id: null, dia: null },
        { distancia_m: 1000, segundos: 230, actividad_id: null, dia: null },
      ],
      carreras: 4,
      conRitmo: 4,
      primera: null,
    });
    expect(c.map((p) => p.x)).toEqual([1000, 5000]);
    expect(c[1].y).toBeCloseTo(261.6, 5);
  });

  it("«en suave» es Z1 más Z2", () => {
    expect(pctSuave([{ z: 1, pct: 30.4 }, { z: 2, pct: 47.2 }, { z: 3, pct: 22.4 }])).toBe(78);
    expect(nombreDeZona(2)).toBe("Suave");
    expect(nombreDeZona(9)).toBe("Zona 9");
  });
});

describe("dibujarCurva", () => {
  const potencia = [
    { x: 5, y: 900 },
    { x: 60, y: 450 },
    { x: 300, y: 300 },
    { x: 3600, y: 240 },
  ];

  it("sin dos puntos no hay línea", () => {
    expect(dibujarCurva([{ x: 5, y: 900 }], null)).toBeNull();
  });

  it("el eje X va en logaritmo de punta a punta y la potencia parte de cero", () => {
    const g = dibujarCurva(potencia, null, { marcas: [1, 5, 60, 3600, 7200] })!;
    expect(g.puntos[0].px).toBe(0);
    expect(g.puntos.at(-1)!.px).toBe(320);
    // Más vatios, más arriba (menos px).
    expect(g.puntos[0].py).toBeLessThan(g.puntos[1].py);
    // Las marcas de fuera del rango no se pintan.
    expect(g.marcas.map((m) => m.x)).toEqual([5, 60, 3600]);
    // Guías redondas, sin la de cero, y como mucho cuatro.
    expect(g.guias.length).toBeLessThanOrEqual(4);
    expect(g.guias.every((x) => x.valor > 0 && x.valor % 50 === 0)).toBe(true);
  });

  it("el ritmo se invierte: lo rápido arriba", () => {
    const g = dibujarCurva(
      [
        { x: 1000, y: 230 },
        { x: 5000, y: 262 },
        { x: 21097, y: 290 },
      ],
      null,
      { invertir: true },
    )!;
    expect(g.puntos[0].py).toBeLessThan(g.puntos[2].py);
    expect(g.guias.length).toBeGreaterThan(0);
  });

  it("la de contexto comparte escala y dice su altura en cada duración", () => {
    const g = dibujarCurva(potencia, [{ x: 5, y: 1000 }, { x: 300, y: 320 }, { x: 3600, y: 250 }], {})!;
    expect(g.contexto).toMatch(/^M0 /);
    expect(g.contextoEn[300]).toBeLessThan(g.puntos[2].py);
    expect(g.contextoEn[60]).toBeUndefined();
  });
});
