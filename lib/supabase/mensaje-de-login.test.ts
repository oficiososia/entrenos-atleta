import { describe, expect, it } from "vitest";

import { mensajeDeLogin } from "./mensaje-de-login";

describe("mensajeDeLogin", () => {
  it("credenciales mal: en español y con qué hacer", () => {
    expect(mensajeDeLogin({ code: "invalid_credentials", message: "Invalid login credentials" })).toContain("He olvidado mi contraseña");
    expect(mensajeDeLogin({ message: "Invalid login credentials" })).toMatch(/^El email o la contraseña/);
  });
  it("sin confirmar, límite y lo demás", () => {
    expect(mensajeDeLogin({ code: "email_not_confirmed" })).toContain("enlace");
    expect(mensajeDeLogin({ status: 429 })).toContain("Espera");
    expect(mensajeDeLogin({ message: "boom" })).toBe("No hemos podido entrar. Vuelve a probar.");
  });
});
