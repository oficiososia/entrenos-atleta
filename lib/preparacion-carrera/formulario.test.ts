import { describe, expect, it } from "vitest";

import { respuestasDelFormulario } from "./formulario";

const lector = (o: Record<string, string>) => ({ get: (k: string) => (k in o ? o[k]! : null) });

describe("respuestasDelFormulario", () => {
  it("tramos y tiempos: objetivo en minutos, marca en segundos", () => {
    expect(respuestasDelFormulario(lector({ objetivo: "mejorar", objetivo_h: "3", objetivo_min: "45", marca_distancia: "media", marca_h: "1", marca_min: "45", marca_seg: "0", hidratos_entreno_g_h: "30_a_60" }))).toEqual({
      respuestas: { objetivo: "mejorar", tiempo_objetivo_min: 225, marca_distancia: "media", marca_s: 6300, hidratos_entreno_g_h: "30_a_60" },
      errores: {},
    });
  });

  it("valores inventados fuera; la distancia de la marca sin tiempo no se guarda", () => {
    expect(respuestasDelFormulario(lector({ objetivo: "ganar", marca_distancia: "10k" })).respuestas).toEqual({});
  });

  it("tiempos imposibles o marca sin distancia: error, nada guardado", () => {
    expect(respuestasDelFormulario(lector({ objetivo_min: "5" })).errores.tiempo_objetivo).toBeDefined();
    expect(respuestasDelFormulario(lector({ objetivo_h: "3", objetivo_min: "75" })).respuestas).toBeNull();
    expect(respuestasDelFormulario(lector({ marca_min: "45" })).errores.marca).toBe("Elige la distancia de tu marca.");
    expect(respuestasDelFormulario(lector({ marca_distancia: "5k", marca_min: "8" })).errores.marca).toBeDefined();
    expect(respuestasDelFormulario(lector({ marca_distancia: "5k", marca_min: "2x" })).respuestas).toBeNull();
  });

  it("no hay campo de peso ni de salud que leer", () => {
    expect(respuestasDelFormulario(lector({ peso_kg: "70", objetivo: "terminar" })).respuestas).toEqual({ objetivo: "terminar" });
  });
});
