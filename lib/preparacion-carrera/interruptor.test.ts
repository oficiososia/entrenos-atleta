import { describe, expect, it } from "vitest";

import { esRutaDeLaPaginaPublica, formularioPublicoEncendido } from "./interruptor";

describe("el interruptor de la página pública", () => {
  it("apagada salvo PREPARAR_CARRERA_PUBLICO=1", () => {
    expect(formularioPublicoEncendido({})).toBe(false);
    expect(formularioPublicoEncendido({ PREPARAR_CARRERA_PUBLICO: "true" })).toBe(false);
    expect(formularioPublicoEncendido({ PREPARAR_CARRERA_PUBLICO: " 1 " })).toBe(true);
  });

  it("las rutas que el proxy cierra con 404 si está apagada: /preparar, lo de debajo y su API; nada más", () => {
    for (const r of ["/preparar", "/preparar/maraton-valencia", "/preparar/mis-datos/abc", "/api/preparar/baja/abc"]) expect(esRutaDeLaPaginaPublica(r), r).toBe(true);
    for (const r of ["/preparar-carrera", "/preparar-carrera/nuevo", "/informe-carrera/1", "/", "/api/otra"]) expect(esRutaDeLaPaginaPublica(r), r).toBe(false);
  });
});
