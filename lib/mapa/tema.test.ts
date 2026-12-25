import { describe, expect, it } from "vitest";

import { ESTILOS_DEL_MAPA, estiloParaElTema } from "./proveedores";
import { mapaEnOscuro } from "./tema";

describe("mapaEnOscuro", () => {
  it("con `data-theme` en <html>, la página fija su esquema y el mapa lo sigue", () => {
    // `app/globals.css`: `:root[data-theme="dark"] { color-scheme: dark }`.
    expect(mapaEnOscuro({ esquema: "dark", atributo: "dark", sistemaOscuro: false })).toBe(true);
    expect(mapaEnOscuro({ esquema: "light", atributo: "light", sistemaOscuro: true })).toBe(false);
  });

  it("sin esquema fijado manda `data-theme`, y sin él, el sistema", () => {
    expect(mapaEnOscuro({ esquema: "normal", atributo: "dark", sistemaOscuro: false })).toBe(true);
    expect(mapaEnOscuro({ esquema: "light dark", atributo: "light", sistemaOscuro: true })).toBe(false);
    expect(mapaEnOscuro({ esquema: "normal", atributo: null, sistemaOscuro: true })).toBe(true);
    expect(mapaEnOscuro({ esquema: "light dark", atributo: null, sistemaOscuro: false })).toBe(false);
  });

  it("una página que se pinta en claro no lleva un mapa oscuro, diga lo que diga el sistema", () => {
    // Hoy, sin `data-theme`, la app es clara (`:root { color-scheme: light }`).
    expect(mapaEnOscuro({ esquema: "light", atributo: null, sistemaOscuro: true })).toBe(false);
  });

  it("un trozo que es siempre claro (el papel del plan de carrera) no se oscurece con la app", () => {
    expect(mapaEnOscuro({ esquema: "light", atributo: "dark", sistemaOscuro: true })).toBe(false);
  });

  it("un valor que no se conoce no decide nada", () => {
    expect(mapaEnOscuro({ esquema: "", atributo: "sepia", sistemaOscuro: false })).toBe(false);
    expect(mapaEnOscuro({ esquema: " DARK ", atributo: null, sistemaOscuro: false })).toBe(true);
  });
});

describe("estiloParaElTema", () => {
  it("en claro, el dibujo que se pidió", () => {
    expect(estiloParaElTema("calles", false)).toBe("calles");
    expect(estiloParaElTema("claro", false)).toBe("claro");
  });

  it("en oscuro, el dibujo oscuro, se pidiera calles o el gris claro", () => {
    expect(estiloParaElTema("calles", true)).toBe("oscuro");
    expect(estiloParaElTema("claro", true)).toBe("oscuro");
    expect(estiloParaElTema("oscuro", false)).toBe("oscuro");
  });

  it("los tres dibujos son del mismo proveedor: no se pide nada a nadie nuevo", () => {
    for (const url of Object.values(ESTILOS_DEL_MAPA)) expect(url.startsWith("https://tiles.openfreemap.org/styles/")).toBe(true);
  });
});
