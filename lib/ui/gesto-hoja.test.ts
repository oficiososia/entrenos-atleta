import { describe, expect, it } from "vitest";

import {
  HOLGURA,
  TOPE_ARRIBA,
  VELOCIDAD_CIERRE,
  debeCerrar,
  decidirInicio,
  opacidadDelFondo,
  retenerMientrasEspera,
  seguirLaHoja,
  velocidadDe,
} from "./gesto-hoja";

describe("arrastrar la hoja para cerrarla", () => {
  it("no decide hasta la holgura; lo lateral nunca es de la hoja", () => {
    expect(decidirInicio("asa", 2, 3, true)).toBe("esperando");
    expect(decidirInicio("asa", 20, 4, true)).toBe("soltar");
    expect(decidirInicio("cuerpo", -20, 4, true)).toBe("soltar");
  });

  it("el asa arrastra en los dos sentidos, esté donde esté el scroll", () => {
    expect(decidirInicio("asa", 0, 20, false)).toBe("arrastrar");
    expect(decidirInicio("asa", 0, -20, false)).toBe("arrastrar");
  });

  it("la cabecera arrastra hacia abajo; hacia arriba es scroll", () => {
    expect(decidirInicio("cabecera", 0, 20, false)).toBe("arrastrar");
    expect(decidirInicio("cabecera", 0, -20, true)).toBe("soltar");
  });

  it("el cuerpo solo arrastra hacia abajo y con su scroll arriba del todo", () => {
    expect(decidirInicio("cuerpo", 0, 20, true)).toBe("arrastrar");
    expect(decidirInicio("cuerpo", 0, 20, false)).toBe("soltar");
    expect(decidirInicio("cuerpo", 0, -20, true)).toBe("soltar");
  });

  it("retiene el scroll del navegador solo cuando el gesto puede ser de la hoja", () => {
    expect(retenerMientrasEspera("asa", 3, -2, false)).toBe(true);
    expect(retenerMientrasEspera("cuerpo", 0, 3, true)).toBe(true);
    expect(retenerMientrasEspera("cuerpo", 0, 3, false)).toBe(false);
    expect(retenerMientrasEspera("cuerpo", 0, -3, true)).toBe(false);
    expect(retenerMientrasEspera("cabecera", 5, 2, false)).toBe(false);
  });

  it("hacia abajo sigue al dedo tal cual; hacia arriba, con resistencia y con tope", () => {
    expect(seguirLaHoja(0)).toBe(0);
    expect(seguirLaHoja(137)).toBe(137);
    const arriba = seguirLaHoja(-40);
    expect(arriba).toBeLessThan(0);
    expect(arriba).toBeGreaterThan(-40);
    expect(seguirLaHoja(-10_000)).toBeGreaterThan(-TOPE_ARRIBA);
  });

  it("el fondo se aclara en proporción a lo bajado", () => {
    expect(opacidadDelFondo(0, 400)).toBe(1);
    expect(opacidadDelFondo(100, 400)).toBeCloseTo(0.75);
    expect(opacidadDelFondo(800, 400)).toBe(0);
    expect(opacidadDelFondo(-20, 400)).toBe(1);
    expect(opacidadDelFondo(50, 0)).toBe(1);
  });

  it("la velocidad es la del final del gesto, no la media", () => {
    expect(velocidadDe([])).toBe(0);
    expect(velocidadDe([{ t: 0, y: 0 }])).toBe(0);
    // Lento al principio y rápido al final: cuenta el final.
    const muestras = [
      { t: 0, y: 0 },
      { t: 300, y: 10 },
      { t: 350, y: 40 },
      { t: 400, y: 80 },
    ];
    expect(velocidadDe(muestras)).toBeCloseTo(70 / 100);
  });

  it("cierra al pasar el 30 % del alto o con un gesto rápido; si no, vuelve", () => {
    expect(debeCerrar(120, 0, 400)).toBe(true);
    expect(debeCerrar(119, 0, 400)).toBe(false);
    expect(debeCerrar(40, VELOCIDAD_CIERRE, 400)).toBe(true);
    // Rápido pero casi sin recorrido: es un toque nervioso, no un cierre.
    expect(debeCerrar(HOLGURA - 1, 2, 400)).toBe(false);
    // Hacia arriba nunca cierra.
    expect(debeCerrar(-30, 3, 400)).toBe(false);
  });
});
