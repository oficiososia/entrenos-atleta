import { describe, expect, it } from "vitest";

import { esDeLaApp, sesionesAMarcar, TOPE_DE_HILOS } from "./marcar";

const A = "5e510000-0000-4000-8000-000000000001";
const B = "5E510000-0000-4000-8000-000000000002";

describe("qué comentarios se marcan leídos", () => {
  it("solo ids de sesión con forma de uuid, sin repetir", () => {
    expect(sesionesAMarcar({ sesiones: [A, B, A, "no-es-un-id", 7, null, `${A}; drop`] })).toEqual([A, B.toLowerCase()]);
  });

  it("un cuerpo raro no marca nada", () => {
    for (const cuerpo of [null, undefined, "", [], {}, { sesiones: A }, { sesiones: null }]) {
      expect(sesionesAMarcar(cuerpo)).toEqual([]);
    }
  });

  it("no pasa del tope aunque le manden más", () => {
    const muchas = Array.from({ length: 40 }, (_, i) => `5e510000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    expect(sesionesAMarcar({ sesiones: muchas })).toHaveLength(TOPE_DE_HILOS);
  });
});

describe("de dónde viene la petición", () => {
  const cabeceras = (c: Record<string, string>) => ({ get: (n: string) => c[n] ?? null });

  it("el navegador dice que es de la misma app", () => {
    expect(esDeLaApp(cabeceras({ "sec-fetch-site": "same-origin" }))).toBe(true);
  });

  it("desde otra web, o desde un subdominio hermano, no", () => {
    expect(esDeLaApp(cabeceras({ "sec-fetch-site": "cross-site" }))).toBe(false);
    expect(esDeLaApp(cabeceras({ "sec-fetch-site": "same-site" }))).toBe(false);
  });

  it("sin esa cabecera, vale el origen si es el de la app", () => {
    expect(esDeLaApp(cabeceras({ origin: "https://nexo.test", host: "nexo.test" }))).toBe(true);
    expect(esDeLaApp(cabeceras({ origin: "https://otra.web", host: "nexo.test" }))).toBe(false);
    expect(esDeLaApp(cabeceras({ origin: "no es una url", host: "nexo.test" }))).toBe(false);
    expect(esDeLaApp(cabeceras({ host: "nexo.test" }))).toBe(false);
  });
});
