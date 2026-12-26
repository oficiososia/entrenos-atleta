import { describe, expect, it } from "vitest";

import { SIN_CONEXION, esCorteDeRed } from "./corte-de-red";

describe("esCorteDeRed", () => {
  it("reconoce el rechazo de fetch de cada navegador", () => {
    expect(esCorteDeRed(new TypeError("Failed to fetch"))).toBe(true);
    expect(esCorteDeRed(new TypeError("NetworkError when attempting to fetch resource."))).toBe(true);
    expect(esCorteDeRed(new TypeError("Load failed"))).toBe(true);
    expect(esCorteDeRed(new TypeError("The network connection was lost."))).toBe(true);
  });

  it("lo que responde el servidor no es un corte", () => {
    expect(esCorteDeRed(new Error("An unexpected response was received from the server."))).toBe(false);
    expect(esCorteDeRed(new Error("Failed to fetch"))).toBe(false);
    expect(esCorteDeRed(new TypeError("Cannot read properties of undefined"))).toBe(false);
    // La redirección de una acción llega como un error con `digest`: nunca es un corte.
    expect(esCorteDeRed(Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;push;/;307;" }))).toBe(false);
    expect(esCorteDeRed(null)).toBe(false);
    expect(esCorteDeRed("Failed to fetch")).toBe(false);
  });

  it("sin conexión, cualquier TypeError del envío es un corte; lo demás sigue sin serlo", () => {
    expect(esCorteDeRed(new TypeError("otra cosa"), true)).toBe(true);
    expect(esCorteDeRed(new Error("otra cosa"), true)).toBe(false);
  });

  it("la frase no lleva rayas y dice qué hacer", () => {
    expect(SIN_CONEXION).toBe("No hay conexión. Vuelve a intentarlo.");
  });
});
