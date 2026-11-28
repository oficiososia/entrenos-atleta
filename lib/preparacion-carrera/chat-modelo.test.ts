import { describe, expect, it } from "vitest";

import { citasSinRepetir, estadoHttpDelTurno, mensajeDeFila, peticionDeLaApp, peticionDelChat, resultadoDePreguntar } from "./chat-modelo";
import { ATRIBUCION_OSM, URL_ATRIBUCION_OSM as URL_OSM } from "./entorno-del-informe";

describe("mensajeDeFila", () => {
  it("las citas y las tablas guardadas; lo raro se cae", () => {
    const m = mensajeDeFila({
      id: "m1",
      rol: "asistente",
      texto: "Hola",
      citas: [{ tipo: "osm", texto: "x" }, { tipo: "ficha", texto: "web", url: "javascript:x" }, { tipo: "rara", texto: "?" }],
      herramientas: [{ nombre: "cerca_de", tabla: { titulo: "T", columnas: ["A", "B"], filas: [["1", "2"], ["solo uno"]] } }, { nombre: "x", tabla: null }],
      created_at: "2027-01-01T00:00:00Z",
    });
    expect(m.citas).toEqual([
      { tipo: "osm", texto: ATRIBUCION_OSM, url: URL_OSM },
      { tipo: "ficha", texto: "web", url: null },
    ]);
    expect(m.tablas).toEqual([{ titulo: "T", columnas: ["A", "B"], filas: [["1", "2"]] }]);
  });

  it("citasSinRepetir", () => {
    const osm = { tipo: "osm" as const, texto: ATRIBUCION_OSM, url: URL_OSM };
    expect(citasSinRepetir([osm, osm, { tipo: "regla", texto: "R1", url: null }])).toHaveLength(2);
  });
});

describe("resultadoDePreguntar", () => {
  it("lee los cinco resultados de la base", () => {
    expect(resultadoDePreguntar({ resultado: "ok", pregunta_id: "p", restantes: 3, historial: [{ rol: "atleta", texto: "a" }, { rol: "x", texto: "b" }] })).toEqual({
      resultado: "ok",
      preguntaId: "p",
      restantes: 3,
      historial: [{ rol: "atleta", texto: "a" }],
    });
    expect(resultadoDePreguntar({ resultado: "tope", vuelve_a: "2027-01-01T10:00:00Z" })).toEqual({ resultado: "tope", vuelveA: "2027-01-01T10:00:00Z" });
    expect(resultadoDePreguntar({ resultado: "no_es_tuyo" })).toEqual({ resultado: "no_es_tuyo" });
    expect(resultadoDePreguntar({ resultado: "tope_global" })).toEqual({ resultado: "tope_global" });
    expect(resultadoDePreguntar({ resultado: "ok" })).toBeNull();
    expect(resultadoDePreguntar(null)).toBeNull();
  });
});

describe("la petición a la ruta", () => {
  const ID = "11111111-1111-4111-8111-111111111111";

  it("peticionDelChat: un uuid y un texto de 1 a 500", () => {
    expect(peticionDelChat({ informeId: ID, texto: "  hola " })).toEqual({ informeId: ID, texto: "hola" });
    expect(peticionDelChat({ informeId: "x", texto: "hola" })).toBeNull();
    expect(peticionDelChat({ informeId: ID, texto: "  " })).toBeNull();
    expect(peticionDelChat({ informeId: ID, texto: "x".repeat(501) })).toBeNull();
    expect(peticionDelChat("hola")).toBeNull();
  });

  it("estadoHttpDelTurno", () => {
    expect(estadoHttpDelTurno({ ok: false, motivo: "tope", vuelveA: null })).toBe(429);
    expect(estadoHttpDelTurno({ ok: false, motivo: "no_es_tuyo" })).toBe(404);
    expect(estadoHttpDelTurno({ ok: true, respuesta: { texto: "", citas: [], tablas: [], restantes: 1 } })).toBe(200);
  });

  it("peticionDeLaApp: mismo origen y JSON; lo demás, fuera (CSRF)", () => {
    const h = (o: Record<string, string>) => new Headers(o);
    expect(peticionDeLaApp(h({ origin: "https://nexo.app", host: "nexo.app", "content-type": "application/json" }), "https://nexo.app/api/chat-carrera")).toBe(true);
    expect(peticionDeLaApp(h({ origin: "https://mala.com", host: "nexo.app", "content-type": "application/json" }), "https://nexo.app/x")).toBe(false);
    expect(peticionDeLaApp(h({ origin: "https://nexo.app", host: "nexo.app", "content-type": "text/plain" }), "https://nexo.app/x")).toBe(false);
    expect(peticionDeLaApp(h({ host: "nexo.app", "content-type": "application/json" }), "https://nexo.app/x")).toBe(false);
  });
});
