import { describe, expect, it } from "vitest";

import { fraseTraer, hayNuevas, leerRespuestaTraer } from "./traer-al-momento";

describe("leerRespuestaTraer", () => {
  it("traídas, con cuántas nuevas", () => {
    expect(leerRespuestaTraer(200, { resultado: "traidas", nuevas: 1, guardadas: 2 })).toEqual({ resultado: "traidas", nuevas: 1 });
    expect(leerRespuestaTraer(200, { resultado: "traidas", nuevas: "x" })).toEqual({ resultado: "traidas", nuevas: 0 });
    expect(leerRespuestaTraer(200, { resultado: "traidas", nuevas: -3 })).toEqual({ resultado: "traidas", nuevas: 0 });
  });

  it("los estados sin traída", () => {
    expect(leerRespuestaTraer(200, { resultado: "al-dia" })).toEqual({ resultado: "al-dia" });
    expect(leerRespuestaTraer(200, { resultado: "sin-emparejar" })).toEqual({ resultado: "sin-emparejar" });
    expect(leerRespuestaTraer(200, { resultado: "sin-configurar" })).toEqual({ resultado: "no-disponible" });
  });

  it("los códigos", () => {
    expect(leerRespuestaTraer(404, null)).toEqual({ resultado: "no-disponible" });
    expect(leerRespuestaTraer(429, { resultado: "limitado" })).toEqual({ resultado: "limitado" });
    expect(leerRespuestaTraer(401, { error: "x" })).toEqual({ resultado: "error" });
    expect(leerRespuestaTraer(200, "nada")).toEqual({ resultado: "error" });
    expect(leerRespuestaTraer(200, { resultado: "raro" })).toEqual({ resultado: "error" });
  });

  it("hayNuevas solo con alguna nueva", () => {
    expect(hayNuevas({ resultado: "traidas", nuevas: 2 })).toBe(true);
    expect(hayNuevas({ resultado: "traidas", nuevas: 0 })).toBe(false);
    expect(hayNuevas({ resultado: "al-dia" })).toBe(false);
  });
});

describe("fraseTraer", () => {
  it("dice cuántos ha traído, en singular y plural", () => {
    expect(fraseTraer({ resultado: "traidas", nuevas: 1 })).toBe("1 entreno nuevo.");
    expect(fraseTraer({ resultado: "traidas", nuevas: 3 })).toBe("3 entrenos nuevos.");
    expect(fraseTraer({ resultado: "traidas", nuevas: 0 })).toBe("Ya lo tenías todo: nada nuevo.");
  });

  it("los demás estados tienen su frase", () => {
    for (const resultado of ["al-dia", "limitado", "sin-emparejar", "no-disponible", "error"] as const) {
      expect(fraseTraer({ resultado }).length).toBeGreaterThan(0);
    }
  });
});
