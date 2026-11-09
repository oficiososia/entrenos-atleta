import { describe, expect, it } from "vitest";

import {
  MAX_TEXTO,
  PANTALLA_GENERAL,
  clasificarFallo,
  fechaCorta,
  pantallaDeRuta,
  rutaInterna,
  validarSugerencia,
} from "./sugerencias";

describe("validarSugerencia", () => {
  it("acepta un fallo con su pantalla y la ruta de la que viene", () => {
    const r = validarSugerencia({ tipo: "fallo", texto: "  No carga  ", pantalla: "Analítica", desde: "/analitica?p=1", userAgent: "Safari" });
    expect(r).toEqual({ ok: true, datos: { tipo: "fallo", texto: "No carga", pantalla: "Analítica · /analitica", userAgent: "Safari" } });
  });

  it("sin pantalla válida, «General»; sin navegador, null", () => {
    const r = validarSugerencia({ tipo: "idea", texto: "x", pantalla: "<script>" });
    expect(r.ok && r.datos).toEqual({ tipo: "idea", texto: "x", pantalla: PANTALLA_GENERAL, userAgent: null });
  });

  it("rechaza tipo raro, texto vacío y texto de más", () => {
    expect(validarSugerencia({ tipo: "queja", texto: "x", pantalla: "" })).toMatchObject({ ok: false, campo: "tipo" });
    expect(validarSugerencia({ tipo: "idea", texto: "   ", pantalla: "" })).toMatchObject({ ok: false, campo: "texto" });
    expect(validarSugerencia({ tipo: "idea", texto: "a".repeat(MAX_TEXTO + 1), pantalla: "" })).toMatchObject({ ok: false, campo: "texto" });
    expect(validarSugerencia({ tipo: "idea", texto: "a".repeat(MAX_TEXTO), pantalla: "" }).ok).toBe(true);
  });

  it("recorta el navegador a 300", () => {
    const r = validarSugerencia({ tipo: "idea", texto: "x", pantalla: "", userAgent: "u".repeat(500) });
    expect(r.ok && r.datos.userAgent?.length).toBe(300);
  });
});

describe("rutas y pantallas", () => {
  it("solo rutas internas limpias", () => {
    expect(rutaInterna("/calendario/2026-11-09#x")).toBe("/calendario/2026-11-09");
    expect(rutaInterna("https://malo.com")).toBeNull();
    expect(rutaInterna("//malo.com")).toBeNull();
    expect(rutaInterna("/a b")).toBeNull();
    expect(rutaInterna(undefined)).toBeNull();
  });

  it("la pantalla más específica de una ruta", () => {
    expect(pantallaDeRuta("/")).toBe("Hoy");
    expect(pantallaDeRuta("/calendario/2026-11-09")).toBe("Calendario");
    expect(pantallaDeRuta("/ajustes/disponibilidad")).toBe("Ajustes");
    expect(pantallaDeRuta("/desconocida")).toBeNull();
    expect(pantallaDeRuta(null)).toBeNull();
  });
});

describe("clasificarFallo", () => {
  it("el límite diario, la tabla que falta y lo demás", () => {
    expect(clasificarFallo({ code: "P0001", message: "nexo_sugerencias_limite_diario" })).toBe("limite");
    expect(clasificarFallo({ code: "PGRST205", message: "no table" })).toBe("sin_tabla");
    expect(clasificarFallo({ code: "42501", message: "rls" })).toBe("otro");
    expect(clasificarFallo(null)).toBe("otro");
  });
});

describe("fechaCorta", () => {
  it("sin año si es este año; con año si no", () => {
    const hoy = new Date("2026-11-09T12:00:00Z");
    expect(fechaCorta("2026-11-09T10:00:00Z", hoy)).toBe("9 nov");
    expect(fechaCorta("2025-03-01T10:00:00Z", hoy)).toMatch(/1 mar.* 2025/);
    expect(fechaCorta("nada", hoy)).toBe("");
  });
});
