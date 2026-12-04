import { describe, expect, it } from "vitest";

import { CIFRA_DE_HIDRATOS_ENTRENO, ETIQUETAS, respuestasDelFormulario } from "./formulario";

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

describe("respuestasDelFormulario · lo que va a tomar en carrera (NUTRICION-TOMAS §4)", () => {
  const REF = "00000000-0000-4000-8000-000000000001";
  const libre = { tipo: "gel", nombre: "Mi gel", hidratos_g: 30, cafeina_mg: null, sodio_mg: 40 };

  it("la lista del campo oculto, validada con la regla de la base", () => {
    const r = respuestasDelFormulario(lector({ productos: JSON.stringify([{ ref: REF }, { libre }]) }));
    expect(r).toEqual({ respuestas: { productos: [{ ref: REF }, { libre }] }, errores: {} });
  });

  it("vacío o ausente: sin productos y sin error", () => {
    expect(respuestasDelFormulario(lector({ productos: "" }))).toEqual({ respuestas: {}, errores: {} });
    expect(respuestasDelFormulario(lector({}))).toEqual({ respuestas: {}, errores: {} });
  });

  it.each([
    ["no es JSON", "{"],
    ["siete productos", JSON.stringify(Array.from({ length: 7 }, () => ({ libre })))],
    ["un uuid malo", JSON.stringify([{ ref: "no-es-un-uuid" }])],
    ["un nombre con correo", JSON.stringify([{ libre: { ...libre, nombre: "yo@correo.es" } }])],
    ["un teléfono en el nombre", JSON.stringify([{ libre: { ...libre, nombre: "Juan 666555444" } }])],
    ["hidratos de más", JSON.stringify([{ libre: { ...libre, hidratos_g: 151 } }])],
    ["cafeína con decimales", JSON.stringify([{ libre: { ...libre, cafeina_mg: 2.5 } }])],
    ["el mismo del catálogo dos veces", JSON.stringify([{ ref: REF }, { ref: REF }])],
  ])("%s: error y nada guardado", (_, valor) => {
    const r = respuestasDelFormulario(lector({ productos: valor, objetivo: "terminar" }));
    expect(r.respuestas).toBeNull();
    expect(r.errores.productos).toBeDefined();
  });

  it("la cafeína: «¿ya la has probado?» solo cuenta con «sí»", () => {
    expect(respuestasDelFormulario(lector({ cafeina_quiere: "si", cafeina_probada: "no" })).respuestas).toEqual({ cafeina_quiere: "si", cafeina_probada: "no" });
    expect(respuestasDelFormulario(lector({ cafeina_quiere: "no", cafeina_probada: "si" })).respuestas).toEqual({ cafeina_quiere: "no" });
    expect(respuestasDelFormulario(lector({ cafeina_probada: "si" })).respuestas).toEqual({});
    expect(respuestasDelFormulario(lector({ cafeina_quiere: "quizas" })).respuestas).toEqual({});
  });
});

describe("los hidratos en entreno, en geles (4-dic)", () => {
  it("la etiqueta cuenta geles (uno ≈ 20-30 g) y la cifra va aparte; las claves no cambian", () => {
    expect(ETIQUETAS.hidratos_entreno_g_h).toEqual({ nunca: "Nada", hasta_30: "Hasta 1 gel por hora", "30_a_60": "1–2 geles por hora", mas_de_60: "Más de 2 geles por hora" });
    expect(CIFRA_DE_HIDRATOS_ENTRENO).toEqual({ hasta_30: "hasta 30 gramos de hidratos por hora", "30_a_60": "30–60 gramos de hidratos por hora", mas_de_60: "más de 60 gramos de hidratos por hora" });
  });
});
