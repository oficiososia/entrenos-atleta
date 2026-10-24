import { describe, expect, it } from "vitest";

import { avisoDe, leerRespuesta } from "./mandar-a-mi-reloj";

describe("leerRespuesta", () => {
  it("lee el contrato de la app del entrenador", () => {
    expect(leerRespuesta({ resultado: "enviado", enviadas: 3, fallidas: 1 })).toEqual({
      resultado: "enviado",
      enviadas: 3,
      yaEstaban: undefined,
      fallidas: 1,
      reintentarEnS: undefined,
    });
  });
  it("lo que no entiende es error, nunca «enviado»", () => {
    expect(leerRespuesta(null).resultado).toBe("error");
    expect(leerRespuesta({ error: "Sesión no válida." }).resultado).toBe("error");
    expect(leerRespuesta({ resultado: "hackeado" }).resultado).toBe("error");
    expect(leerRespuesta({ resultado: "enviado", enviadas: -2 }).enviadas).toBeUndefined();
  });
});

describe("avisoDe", () => {
  it("enviado / ya estaba", () => {
    expect(avisoDe({ resultado: "enviado", enviadas: 2 })).toEqual({ tono: "ok", texto: "Enviado a tu reloj." });
    expect(avisoDe({ resultado: "ya-estaba" }).texto).toBe("Ya estaba en tu reloj.");
    expect(avisoDe({ resultado: "enviado", fallidas: 1 }).texto).toBe("Enviado a tu reloj. 1 no se ha podido mandar.");
  });
  it("sin intervals.icu y sin aceptar al entrenador llevan al asistente", () => {
    expect(avisoDe({ resultado: "sin-icu" }).enlace?.href).toBe("/integraciones");
    const na = avisoDe({ resultado: "no-aceptado" });
    expect(na.texto).toMatch(/entrenador/);
    expect(na.enlace?.href).toBe("/integraciones");
  });
  it("limitado dice cuánto esperar si es más de un minuto", () => {
    expect(avisoDe({ resultado: "limitado", reintentarEnS: 30 }).texto).toBe("Espera un momento y vuelve a probar.");
    expect(avisoDe({ resultado: "limitado", reintentarEnS: 150 }).texto).toBe("Espera 3 min y vuelve a probar.");
  });
  it("error y nada", () => {
    expect(avisoDe({ resultado: "error" }).tono).toBe("error");
    expect(avisoDe({ resultado: "nada" }).texto).toBe("No hay entrenos que mandar.");
  });
});

describe("avisoDe — ¿le llega a su reloj? (el caso del 24-oct)", () => {
  it("Garmin solo para actividades: no dice «Enviado a tu reloj», dice qué activar", () => {
    const a = avisoDe({ resultado: "enviado", enviadas: 2, reloj: "garmin-sin-entrenos" });
    expect(a.texto).not.toContain("Enviado a tu reloj");
    expect(a.texto).toContain("«Upload planned workouts»");
    expect(a.enlace).toEqual({ href: "/integraciones", texto: "Cómo se hace" });
    expect(a.tono).toBe("info");
  });
  it("ya estaba, sin reloj que reciba", () => {
    const a = avisoDe({ resultado: "ya-estaba", reloj: "sin-reloj" });
    expect(a.texto).toMatch(/^Ya estaba en tu calendario de intervals.icu, pero no tienes ningún reloj/);
    expect(a.enlace?.href).toBe("/integraciones");
  });
  it("recibe o no se sabe: como siempre", () => {
    expect(avisoDe({ resultado: "enviado", reloj: "recibe" }).texto).toBe("Enviado a tu reloj.");
    expect(avisoDe({ resultado: "enviado" }).texto).toBe("Enviado a tu reloj.");
  });
  it("leerRespuesta acepta el reloj conocido e ignora lo demás", () => {
    expect(leerRespuesta({ resultado: "enviado", reloj: "garmin-sin-entrenos" }).reloj).toBe("garmin-sin-entrenos");
    expect(leerRespuesta({ resultado: "enviado", reloj: "otro" }).reloj).toBeUndefined();
  });
});
