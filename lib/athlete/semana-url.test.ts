import { describe, expect, it } from "vitest";

import { hrefDeLaSemana, lunesDeLaDireccion } from "./semana-url";

const HOY = "2026-12-31"; // jueves

describe("lunesDeLaDireccion", () => {
  it("sin fecha, o con una que no vale, la semana en curso", () => {
    for (const v of [undefined, null, "", "ayer", "2026-02-31", "2026-13-01", ["2026-12-14", "2026-12-07"]]) {
      expect(lunesDeLaDireccion(v, HOY)).toBe("2026-12-28");
    }
  });

  it("cualquier día vale por su lunes, también a caballo del año", () => {
    expect(lunesDeLaDireccion("2026-12-17", HOY)).toBe("2026-12-14");
    expect(lunesDeLaDireccion("2027-01-03", "2027-01-08")).toBe("2026-12-28");
  });

  it("una semana que no ha empezado es la de ahora", () => {
    expect(lunesDeLaDireccion("2027-01-04", HOY)).toBe("2026-12-28");
  });
});

describe("hrefDeLaSemana", () => {
  it("la de ahora no lleva fecha; las demás, su lunes; el origen viaja", () => {
    expect(hrefDeLaSemana()).toBe("/calendario/semana");
    expect(hrefDeLaSemana({ lunes: "2026-12-28", hoy: HOY, desde: "hoy" })).toBe("/calendario/semana?desde=hoy");
    expect(hrefDeLaSemana({ lunes: "2026-12-21", hoy: HOY, desde: "hoy" })).toBe("/calendario/semana?lunes=2026-12-21&desde=hoy");
  });
});
