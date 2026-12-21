import { describe, expect, it } from "vitest";

import { fechaCortaDelUmbral, textoFijadoEl } from "./umbral-fijado-el";

const AHORA = new Date("2026-12-21T10:00:00Z");

describe("textoFijadoEl", () => {
  it("dice el día y el mes en corto, sin año si es de este año", () => {
    expect(textoFijadoEl("2026-12-03T09:15:00+00:00", AHORA)).toBe("Fijado el 3 dic por tu entrenador");
  });

  it("con año si es de otro", () => {
    expect(fechaCortaDelUmbral("2025-10-12T09:15:00Z", AHORA)).toBe("12 oct 2025");
  });

  it("cuenta el día en hora de Madrid (las 23:30 UTC del 2 son ya el 3)", () => {
    expect(fechaCortaDelUmbral("2026-12-02T23:30:00Z", AHORA)).toBe("3 dic");
  });

  it("sin fecha, o una que no se entiende, no dice nada", () => {
    expect(textoFijadoEl(null, AHORA)).toBeNull();
    expect(textoFijadoEl(undefined, AHORA)).toBeNull();
    expect(textoFijadoEl("no es una fecha", AHORA)).toBeNull();
  });
});
