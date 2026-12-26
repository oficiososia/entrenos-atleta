import { describe, expect, it } from "vitest";

import { hrefDeLaFicha, hrefDeLaFuerzaGuiada, idCompartido, origenDeLaFicha, volverAHoy } from "./enlace";

describe("hrefDeLaFicha", () => {
  it("sin nada, el día a secas", () => {
    expect(hrefDeLaFicha("2026-12-23")).toBe("/calendario/dia/2026-12-23");
    expect(hrefDeLaFicha("2026-12-23", { sesion: null, desde: null })).toBe("/calendario/dia/2026-12-23");
  });

  it("lleva la sesión pulsada y el origen, en ese orden", () => {
    expect(hrefDeLaFicha("2026-12-23", { sesion: "a-2" })).toBe("/calendario/dia/2026-12-23?sesion=a-2");
    expect(hrefDeLaFicha("2026-12-23", { desde: "hoy" })).toBe("/calendario/dia/2026-12-23?desde=hoy");
    expect(hrefDeLaFicha("2026-12-23", { sesion: "a-2", desde: "hoy" })).toBe(
      "/calendario/dia/2026-12-23?sesion=a-2&desde=hoy",
    );
  });
});

describe("hrefDeLaFuerzaGuiada", () => {
  it("conserva el origen y dice si se viene de «Empezar»", () => {
    expect(hrefDeLaFuerzaGuiada("a-1")).toBe("/fuerza/a-1");
    expect(hrefDeLaFuerzaGuiada("a-1", { empezar: true })).toBe("/fuerza/a-1?empezar=1");
    expect(hrefDeLaFuerzaGuiada("a-1", { empezar: true, desde: "hoy" })).toBe("/fuerza/a-1?empezar=1&desde=hoy");
  });
});

describe("origenDeLaFicha", () => {
  it("solo reconoce lo que conoce: lo demás es el Calendario", () => {
    expect(origenDeLaFicha("hoy")).toBe("hoy");
    expect(origenDeLaFicha("avisos")).toBe("avisos");
    expect(origenDeLaFicha("chat")).toBe("chat");
    expect(origenDeLaFicha("calendario")).toBeNull();
    expect(origenDeLaFicha("//otro.sitio")).toBeNull();
    expect(origenDeLaFicha(["hoy", "hoy"])).toBeNull();
    expect(origenDeLaFicha(undefined)).toBeNull();
  });
});

describe("volverAHoy", () => {
  it("a hoy, o al día que se miraba en «Hoy»", () => {
    expect(volverAHoy("2026-12-23", "2026-12-23")).toBe("/");
    expect(volverAHoy("2026-12-24", "2026-12-23")).toBe("/?day=2026-12-24");
  });
});

describe("idCompartido", () => {
  const dos = [{ id: "bici" }, { id: "carrera" }];

  it("la sesión pulsada, si es de esta ficha", () => {
    expect(idCompartido(dos, "carrera")).toBe("carrera");
    expect(idCompartido(dos, "bici")).toBe("bici");
  });

  it("sin pulsar ninguna (o pulsando una de otra ficha), la primera", () => {
    expect(idCompartido(dos, null)).toBe("bici");
    expect(idCompartido(dos, "otra")).toBe("bici");
    expect(idCompartido([], "otra")).toBeNull();
  });
});
