import { describe, expect, it } from "vitest";

import { destinoSeguro, leerEnlace } from "./enlace-de-correo";

const q = (s: string) => new URLSearchParams(s);

describe("leerEnlace", () => {
  it("token_hash de invitación o recuperación", () => {
    expect(leerEnlace(q("token_hash=abc&type=invite"))).toEqual({ forma: "token_hash", tokenHash: "abc", tipo: "invite" });
    expect(leerEnlace(q("token_hash=abc&type=recovery"))).toEqual({ forma: "token_hash", tokenHash: "abc", tipo: "recovery" });
  });
  it("un tipo que no es de estos no se verifica (p. ej. signup, que está cerrado)", () => {
    expect(leerEnlace(q("token_hash=abc&type=signup"))).toEqual({ forma: "fragmento" });
  });
  it("code de PKCE", () => expect(leerEnlace(q("code=xyz"))).toEqual({ forma: "code", code: "xyz" }));
  it("sin nada: la sesión viene en el fragmento", () => expect(leerEnlace(q(""))).toEqual({ forma: "fragmento" }));
});

describe("destinoSeguro", () => {
  it("rutas internas sí", () => expect(destinoSeguro("/ajustes")).toBe("/ajustes"));
  it("fuera de la app no", () => {
    expect(destinoSeguro("https://malo.test")).toBe("/poner-contrasena");
    expect(destinoSeguro("//malo.test")).toBe("/poner-contrasena");
    expect(destinoSeguro("/\\malo.test")).toBe("/poner-contrasena");
    expect(destinoSeguro(null)).toBe("/poner-contrasena");
  });
});
