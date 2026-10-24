import { describe, expect, it } from "vitest";

import { avisoDe, leerRespuesta, urlDePublicar } from "./mandar-a-mi-reloj";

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

describe("urlDePublicar", () => {
  it("sin barras dobles", () => {
    expect(urlDePublicar("https://entrenos-online.vercel.app/")).toBe("https://entrenos-online.vercel.app/api/atleta/publicar");
  });
});
