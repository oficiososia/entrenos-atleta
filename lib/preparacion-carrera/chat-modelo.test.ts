import { describe, expect, it } from "vitest";

import {
  adultoParaElChat,
  AVISO_DEL_CHAT_CON_IA,
  AVISO_DEL_CHAT_SIN_IA,
  AVISO_LO_LEE_EL_ENTRENADOR,
  citasSinRepetir,
  estadoHttpDelTurno,
  LARGO_MAXIMO_DE_PREGUNTA,
  mensajeDeFila,
  peticionDeLaApp,
  peticionDelChat,
  PREGUNTA_DE_SALUD_GUARDADA,
  resultadoDePreguntar,
} from "./chat-modelo";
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

describe("adultoParaElChat (VALIDACION-DATOS §6: IA solo con `adulto === true`)", () => {
  const HOY = "2026-11-29";
  it("la fecha de su ficha manda: 18 cumplidos sí, 17 no", () => {
    expect(adultoParaElChat({ adultoDelInforme: null, nacimiento: "2008-11-29", hoy: HOY })).toBe(true);
    expect(adultoParaElChat({ adultoDelInforme: true, nacimiento: "2008-11-30", hoy: HOY })).toBe(false);
  });
  it("sin fecha, el `adulto` del informe; sin nada, NO", () => {
    expect(adultoParaElChat({ adultoDelInforme: true, nacimiento: null, hoy: HOY })).toBe(true);
    expect(adultoParaElChat({ adultoDelInforme: null, nacimiento: null, hoy: HOY })).toBe(false);
    expect(adultoParaElChat({ adultoDelInforme: "si", nacimiento: "no-es-fecha", hoy: HOY })).toBe(false);
  });
  it("si una de las dos dice menor, menor", () => {
    expect(adultoParaElChat({ adultoDelInforme: false, nacimiento: "1990-01-01", hoy: HOY })).toBe(false);
  });
});

describe("los avisos de la hoja y la marca de salud", () => {
  it("dicen quién contesta, que no escriba de salud y que lo lee su entrenador", () => {
    expect(AVISO_DEL_CHAT_CON_IA).toMatch(/IA \(Claude\).*puede equivocarse.*salud/);
    expect(AVISO_DEL_CHAT_SIN_IA).toMatch(/sin IA.*salud/);
    expect(AVISO_LO_LEE_EL_ENTRENADOR).toBe("Tu entrenador puede leer esta conversación.");
    expect(PREGUNTA_DE_SALUD_GUARDADA).toBe("[pregunta de salud]");
    // La marca no es de salud para la puerta (no vuelve a entrar en bucle) y cabe en el CHECK de la base.
    expect(PREGUNTA_DE_SALUD_GUARDADA.length).toBeLessThanOrEqual(LARGO_MAXIMO_DE_PREGUNTA);
  });
});
