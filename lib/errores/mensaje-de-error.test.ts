import { describe, expect, it } from "vitest";

import { esFalloDeCarga, mensajeDeError } from "./mensaje-de-error";

describe("mensajeDeError", () => {
  it("un trozo que no carga se reconoce y no enseña la ruta", () => {
    const e = new Error("Failed to load chunk /_next/static/chunks/abc.js from module 123");
    expect(esFalloDeCarga(e)).toBe(true);
    expect(mensajeDeError(e)).not.toMatch(/chunk|_next/i);
    expect(esFalloDeCarga({ name: "ChunkLoadError", message: "x" })).toBe(true);
  });
  it("cualquier otro error sale con el texto genérico, nunca el crudo", () => {
    const e = new Error("canceling statement due to statement timeout");
    expect(esFalloDeCarga(e)).toBe(false);
    expect(mensajeDeError(e)).not.toMatch(/statement/i);
    expect(mensajeDeError(null)).toMatch(/No hemos podido/);
  });
});
