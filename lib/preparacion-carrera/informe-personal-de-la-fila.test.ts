import { describe, expect, it } from "vitest";

import { entradaDelPintorDeLaFila, fechaDeLaEntrega, type LoQueLeeLaPagina } from "./informe-personal-de-la-fila";
import { informeDeFila } from "./modelo";

const CARRERA = { clave: "maraton-sevilla", nombre: "Zurich Maratón de Sevilla", fecha: "2027-02-21", edicion: 2027 };
const PARAMETROS = { margen_cajon_min: 25 };

function fila(extra: Record<string, unknown> = {}) {
  return informeDeFila({
    id: "inf-1",
    athlete_id: "atl-1",
    peticion_id: null,
    version: 3,
    estado: "listo",
    entradas: { respuestas: { objetivo: "terminar" }, carrera: CARRERA, entorno: { lugares: [] }, parametros: PARAMETROS },
    cifras: { plan: { disciplina: "maraton" }, clima: { origen: "prevision" } },
    secciones: [{ clave: "resumen", texto: "Hola", origen: "reglas", visible: true }],
    generado_at: "2026-12-01T10:00:00Z",
    entregado_at: "2026-12-02T23:30:00Z",
    created_at: "2026-11-30T09:00:00Z",
    ...extra,
  });
}

const PAGINA: LoQueLeeLaPagina = {
  hoy: "2026-12-06",
  entrenador: "Borja",
  mapas: [],
  atribucionDelTiempo: "Datos: Open-Meteo.com",
  politicaPrivacidadUrl: "https://nexo.example/privacidad",
};

describe("entradaDelPintorDeLaFila — la fila de Nexo, en la versión y el contexto del pintor único", () => {
  it("la versión: lo congelado en la fila", () => {
    expect(entradaDelPintorDeLaFila(fila(), PAGINA)?.version).toEqual({
      entradas: { carrera: CARRERA, respuestas: { objetivo: "terminar" }, entorno: { lugares: [] }, parametros: PARAMETROS },
      cifras: { plan: { disciplina: "maraton" }, clima: { origen: "prevision" } },
      secciones: [{ clave: "resumen", texto: "Hola", origen: "reglas", visible: true }],
      n: 3,
    });
  });

  it("el contexto: lo de la fila y lo de la página", () => {
    expect(entradaDelPintorDeLaFila(fila(), PAGINA)?.contexto).toEqual({
      fecha: "2026-12-03",
      hoy: "2026-12-06",
      sinRevisar: false,
      para: null,
      entrenador: "Borja",
      atribucionDelTiempo: "Datos: Open-Meteo.com",
      mapas: [],
      informeId: "inf-1",
      esExterno: false,
      politicaPrivacidadUrl: "https://nexo.example/privacidad",
    });
  });

  it("la fecha es el día de la entrega EN MADRID (23:30Z del 2 = 00:30 del 3); sin ella, la de generado", () => {
    expect(fechaDeLaEntrega(fila())).toBe("2026-12-03");
    expect(fechaDeLaEntrega(fila({ entregado_at: null }))).toBe("2026-12-01");
    expect(fechaDeLaEntrega(fila({ entregado_at: null, generado_at: null }))).toBeNull();
  });

  it("sin revisar (la entrega automática de la petición): sin fecha de aprobación", () => {
    const e = entradaDelPintorDeLaFila(fila({ sin_revisar: true, athlete_id: null, peticion_id: "pet-1" }), PAGINA);
    expect(e?.contexto.fecha).toBeNull();
    expect(e?.contexto.sinRevisar).toBe(true);
  });

  it("ni el atleta ni la petición pública son externos; sin ninguno de los dos, sí", () => {
    expect(entradaDelPintorDeLaFila(fila({ athlete_id: null, peticion_id: "pet-1" }), PAGINA)?.contexto.esExterno).toBe(false);
    expect(entradaDelPintorDeLaFila(fila({ athlete_id: null, peticion_id: null }), PAGINA)?.contexto.esExterno).toBe(true);
  });

  it("sin carrera, sin cifras o sin plan: null (la página enseña la espera)", () => {
    expect(entradaDelPintorDeLaFila(fila({ entradas: { respuestas: {} } }), PAGINA)).toBeNull();
    expect(entradaDelPintorDeLaFila(fila({ cifras: null }), PAGINA)).toBeNull();
    expect(entradaDelPintorDeLaFila(fila({ cifras: { plan: null } }), PAGINA)).toBeNull();
  });

  it("lo que la página no da sale null; sin secciones, []", () => {
    const e = entradaDelPintorDeLaFila(fila({ secciones: null, entradas: { carrera: CARRERA } }), { hoy: "2026-12-06", entrenador: null });
    expect(e?.version.secciones).toEqual([]);
    expect(e?.version.entradas).toMatchObject({ carrera: CARRERA, respuestas: {} });
    expect(e?.contexto).toMatchObject({ mapas: null, atribucionDelTiempo: null, politicaPrivacidadUrl: null, para: null, entrenador: null });
  });
});
