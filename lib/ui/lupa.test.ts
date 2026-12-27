import { describe, expect, it } from "vitest";

import { aumento, dock, dockDeTramos, ladoDelValor, masCercano } from "./lupa";

describe("aumento: cuánto crece según lo cerca que está el dedo", () => {
  const m = { radio: 60, maximo: 0.4 };
  it("lo de debajo, lo que más; el vecino, menos; lo lejano, nada", () => {
    expect(aumento(0, m)).toBeCloseTo(1.4);
    expect(aumento(30, m)).toBeCloseTo(1.2);
    expect(aumento(60, m)).toBe(1);
    expect(aumento(500, m)).toBe(1);
  });
  it("igual a los dos lados", () => {
    expect(aumento(-25, m)).toBe(aumento(25, m));
  });
});

describe("masCercano: a qué apunta el dedo", () => {
  it("el centro que tiene más cerca, también fuera de la fila", () => {
    const centros = [40, 120, 200];
    expect(masCercano(centros, 90)).toBe(1);
    expect(masCercano(centros, -30)).toBe(0);
    expect(masCercano(centros, 900)).toBe(2);
  });
  it("sin centros, ninguno", () => {
    expect(masCercano([], 10)).toBe(-1);
  });
});

describe("dock: la fila que se abre bajo el dedo", () => {
  const medidas = { ancho: 320, radio: 60, fuerza: 0.7 };
  const barras = Array.from({ length: 12 }, (_, i) => ({ inicio: i * 27, fin: i * 27 + 20 }));

  it.each([0, 75, 160, 313, 320])("con el dedo en %i los extremos no se mueven y nada se cruza", (foco) => {
    expect(dock(0, foco, medidas)).toBeCloseTo(0);
    expect(dock(320, foco, medidas)).toBeCloseTo(320);
    for (let x = 1; x <= 320; x++) expect(dock(x, foco, medidas)).toBeGreaterThan(dock(x - 1, foco, medidas));
  });

  it("la barra de debajo es la más ancha, las vecinas menos y ninguna pisa a otra", () => {
    const i = 5;
    const foco = (barras[i]!.inicio + barras[i]!.fin) / 2;
    const r = dockDeTramos(barras, foco, medidas);
    expect(r[i]!.z).toBeGreaterThan(1.3);
    expect(r[i]!.z).toBeGreaterThan(r[i - 1]!.z);
    expect(r[i - 1]!.z).toBeGreaterThan(r[i - 2]!.z);
    const cajas = barras.map((b, k) => {
      const centro = (b.inicio + b.fin) / 2 + r[k]!.x;
      const medio = ((b.fin - b.inicio) * r[k]!.z) / 2;
      return [centro - medio, centro + medio] as const;
    });
    for (let k = 1; k < cajas.length; k++) expect(cajas[k]![0]).toBeGreaterThan(cajas[k - 1]![1]);
  });

  it("una fila sin ancho se queda como está", () => {
    expect(dock(5, 0, { ancho: 0, radio: 60, fuerza: 0.7 })).toBe(5);
    expect(dockDeTramos([{ inicio: 0, fin: 0 }], 0, medidas)[0]!.z).toBe(1);
  });
});

it("ladoDelValor: a la izquierda del dedo, salvo cerca del borde izquierdo", () => {
  expect(ladoDelValor(0.1)).toBe("derecha");
  expect(ladoDelValor(0.8)).toBe("izquierda");
});
