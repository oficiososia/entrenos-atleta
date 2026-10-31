import { describe, expect, it } from "vitest";

import {
  BORDE,
  TOPE,
  UMBRAL,
  decidir,
  direccionDe,
  empiezaEnElBorde,
  reconocer,
  seguirAlDedo,
} from "./gesto-horizontal";

const TODO = { siguiente: true, anterior: true };

describe("gesto horizontal", () => {
  it("deja al sistema la franja de los bordes (atrás de iOS)", () => {
    expect(empiezaEnElBorde(BORDE - 1, 390)).toBe(true);
    expect(empiezaEnElBorde(390 - BORDE + 1, 390)).toBe(true);
    expect(empiezaEnElBorde(BORDE, 390)).toBe(false);
    expect(empiezaEnElBorde(200, 390)).toBe(false);
  });

  it("no decide hasta la holgura; luego, lateral o scroll", () => {
    expect(reconocer(4, 3)).toBe("esperando");
    expect(reconocer(14, 5)).toBe("horizontal");
    expect(reconocer(-14, 5)).toBe("horizontal");
    expect(reconocer(5, 14)).toBe("vertical");
    // Empate: no es lateral (gana el scroll, que es lo que el navegador ya hace).
    expect(reconocer(12, 12)).toBe("vertical");
  });

  it("izquierda pide lo siguiente; derecha, lo anterior", () => {
    expect(direccionDe(-80)).toBe("siguiente");
    expect(direccionDe(80)).toBe("anterior");
  });

  it("cambia solo pasado el umbral y más de lado que en vertical", () => {
    expect(decidir(-(UMBRAL - 1), 0, TODO)).toBeNull();
    expect(decidir(-UMBRAL, 0, TODO)).toBe("siguiente");
    expect(decidir(UMBRAL + 20, 10, TODO)).toBe("anterior");
    expect(decidir(-70, 70, TODO)).toBeNull();
    expect(decidir(-70, 90, TODO)).toBeNull();
  });

  it("no cambia hacia un lado donde no hay nada", () => {
    expect(decidir(-100, 0, { siguiente: false, anterior: true })).toBeNull();
    expect(decidir(100, 0, { siguiente: true, anterior: false })).toBeNull();
  });

  it("la tarjeta sigue al dedo con resistencia y sin pasar del tope", () => {
    expect(seguirAlDedo(0, true)).toBe(0);
    const poco = seguirAlDedo(-20, true);
    const mucho = seguirAlDedo(-400, true);
    expect(poco).toBeLessThan(0);
    expect(Math.abs(poco)).toBeLessThan(20);
    expect(Math.abs(mucho)).toBeLessThan(TOPE);
    expect(Math.abs(mucho)).toBeGreaterThan(Math.abs(poco));
    // Hacia donde no hay nada, menos.
    expect(Math.abs(seguirAlDedo(120, false))).toBeLessThan(Math.abs(seguirAlDedo(120, true)));
    expect(Math.abs(seguirAlDedo(4000, false))).toBeLessThan(TOPE / 2);
  });
});
