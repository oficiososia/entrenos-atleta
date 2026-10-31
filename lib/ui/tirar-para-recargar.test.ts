import { describe, expect, it } from "vitest";

import {
  TOPE,
  UMBRAL,
  debeRecargar,
  decidirInicio,
  progresoDe,
  retenerMientrasEspera,
  tirado,
} from "./tirar-para-recargar";

describe("tirar para recargar", () => {
  it("solo es nuestro hacia abajo, en vertical y arriba del todo", () => {
    expect(decidirInicio(2, 4, true)).toBe("esperando");
    expect(decidirInicio(2, 20, true)).toBe("tirar");
    expect(decidirInicio(2, 20, false)).toBe("soltar");
    expect(decidirInicio(2, -20, true)).toBe("soltar");
    expect(decidirInicio(30, 12, true)).toBe("soltar");
  });

  it("retiene al navegador solo si puede acabar siendo un tirón", () => {
    expect(retenerMientrasEspera(1, 3, true)).toBe(true);
    expect(retenerMientrasEspera(1, 3, false)).toBe(false);
    expect(retenerMientrasEspera(1, -3, true)).toBe(false);
    expect(retenerMientrasEspera(5, 3, true)).toBe(false);
  });

  it("el indicador baja con resistencia y sin pasar del tope", () => {
    expect(tirado(0)).toBe(0);
    expect(tirado(-40)).toBe(0);
    const poco = tirado(20);
    const mucho = tirado(2000);
    expect(poco).toBeLessThan(20);
    expect(poco).toBeGreaterThan(15);
    expect(mucho).toBeLessThan(TOPE);
    expect(mucho).toBeGreaterThan(tirado(200));
  });

  it("recarga pasado el umbral, unos 120 px de dedo", () => {
    expect(debeRecargar(UMBRAL - 1)).toBe(false);
    expect(debeRecargar(UMBRAL)).toBe(true);
    expect(debeRecargar(tirado(100))).toBe(false);
    expect(debeRecargar(tirado(125))).toBe(true);
  });

  it("el progreso va de 0 a 1", () => {
    expect(progresoDe(0)).toBe(0);
    expect(progresoDe(UMBRAL / 2)).toBeCloseTo(0.5);
    expect(progresoDe(UMBRAL * 3)).toBe(1);
  });
});
