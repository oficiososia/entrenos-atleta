import { describe, expect, it } from "vitest";

import { avisoDeComprobar, leerRespuestaComprobar, urlDeLaRutaDelAtleta } from "./reloj-del-atleta";

describe("leerRespuestaComprobar — el contrato de /api/atleta/conexiones", () => {
  it("comprobado con un reloj conocido", () => {
    expect(leerRespuestaComprobar(200, { resultado: "comprobado", reloj: "garmin-sin-entrenos", checkedAt: "t" })).toEqual({
      resultado: "comprobado",
      reloj: "garmin-sin-entrenos",
    });
  });
  it("404/405 = la app del entrenador aún no tiene la ruta; 429 = limitado", () => {
    expect(leerRespuestaComprobar(404, null).resultado).toBe("no-disponible");
    expect(leerRespuestaComprobar(405, null).resultado).toBe("no-disponible");
    expect(leerRespuestaComprobar(429, { resultado: "limitado" }).resultado).toBe("limitado");
  });
  it("lo que no entiende es error, nunca «comprobado»", () => {
    expect(leerRespuestaComprobar(200, { resultado: "comprobado", reloj: "inventado" }).resultado).toBe("error");
    expect(leerRespuestaComprobar(200, null).resultado).toBe("error");
    expect(leerRespuestaComprobar(401, { error: "x" }).resultado).toBe("error");
    expect(leerRespuestaComprobar(200, { resultado: "no-aceptado" }).resultado).toBe("no-aceptado");
  });
});

describe("avisoDeComprobar", () => {
  it("recibe → hecho", () => {
    expect(avisoDeComprobar({ resultado: "comprobado", reloj: "recibe" })).toMatchObject({ tono: "ok", marcar: true });
  });
  it("Garmin solo para actividades → no se apunta y dice qué marcar", () => {
    const a = avisoDeComprobar({ resultado: "comprobado", reloj: "garmin-sin-entrenos" });
    expect(a.marcar).toBe(false);
    expect(a.texto).toContain("«Upload planned workouts»");
  });
  it("sin poder comprobarlo por algo que no es suyo → se apunta lo que dice", () => {
    expect(avisoDeComprobar({ resultado: "no-aceptado" }).marcar).toBe(true);
    expect(avisoDeComprobar({ resultado: "no-disponible" }).marcar).toBe(true);
  });
  it("un fallo o el límite no apuntan nada", () => {
    expect(avisoDeComprobar({ resultado: "error" })).toMatchObject({ tono: "error", marcar: false });
    expect(avisoDeComprobar({ resultado: "limitado" }).marcar).toBe(false);
  });
});

describe("urlDeLaRutaDelAtleta", () => {
  it("sin barras dobles", () => {
    expect(urlDeLaRutaDelAtleta("https://entrenos-online.vercel.app/", "publicar")).toBe("https://entrenos-online.vercel.app/api/atleta/publicar");
    expect(urlDeLaRutaDelAtleta("https://x.app", "/conexiones")).toBe("https://x.app/api/atleta/conexiones");
  });
});
