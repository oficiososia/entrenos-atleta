import { describe, expect, it } from "vitest";

import { esFranjaDeLuz, horaEnMadrid, posicionEnLasFranjas } from "./luz-del-dia";

// 2-nov-2026 en Alcobendas (dato real de Open-Meteo del 1-nov): sol de 7:45 a 18:10 (UTC+1).
const luz = { amanecerUtc: "2026-11-02T06:45:00.000Z", atardecerUtc: "2026-11-02T17:10:00.000Z" };
const franja = (h: number) => ({ inicioUtc: new Date(Date.UTC(2026, 10, 1, 23 + h)).toISOString() });

describe("esFranjaDeLuz", () => {
  it("por el punto medio: con sol a las 7:45, la de 7 a 8 es de noche y la de 8 a 9 de día", () => {
    expect(esFranjaDeLuz(franja(7).inicioUtc, luz)).toBe(false);
    expect(esFranjaDeLuz(franja(8).inicioUtc, luz)).toBe(true);
    expect(esFranjaDeLuz(franja(17).inicioUtc, luz)).toBe(true); // 17:30 < 18:10
    expect(esFranjaDeLuz(franja(18).inicioUtc, luz)).toBe(false);
  });
  it("sin dato de luz, no se sabe", () => {
    expect(esFranjaDeLuz(franja(12).inicioUtc, null)).toBeNull();
  });
});

describe("posicionEnLasFranjas", () => {
  const dia = Array.from({ length: 24 }, (_, h) => franja(h));
  it("el amanecer de las 7:45 cae a 3/4 de la franja de las 7", () => {
    expect(posicionEnLasFranjas(luz.amanecerUtc, dia)).toBeCloseTo(7.75);
  });
  it("sobre una tira que empieza a las 6, el atardecer de las 18:10 cae en 12,17", () => {
    expect(posicionEnLasFranjas(luz.atardecerUtc, dia.slice(6, 22))).toBeCloseTo(12 + 10 / 60);
  });
  it("fuera de la tira, null", () => {
    expect(posicionEnLasFranjas(luz.amanecerUtc, dia.slice(10, 22))).toBeNull();
  });
});

describe("horaEnMadrid", () => {
  it("en hora de Madrid", () => {
    expect(horaEnMadrid(luz.amanecerUtc)).toBe("7:45");
    expect(horaEnMadrid(luz.atardecerUtc)).toBe("18:10");
  });
});
