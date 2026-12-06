import { describe, expect, it } from "vitest";

import FILA from "@/lib/preparacion-carrera/fila-de-muestra.json";

import { CAPA_DE_LA_COMPRA, CAPA_DE_LAS_FUENTES, CAPAS, cssDeLasCapas, enumerar, fechaCorta, resumenesDeLasCapas, sitioCorto } from "./capas-del-informe";
import type { InformeDeCarrera } from "./modelo";
import { conPlanDeRitmo } from "./muestra-con-ritmo";

const fila = FILA as unknown as InformeDeCarrera;

describe("las capas del informe en pantalla", () => {
  it("arriba se queda lo del día D: ni el resumen, ni la nota, ni «Tu día D» se pliegan", () => {
    const secciones = CAPAS.map((c) => c.seccion);
    for (const k of ["resumen", "nota", "dia_d"]) expect(secciones).not.toContain(k);
    // Del ritmo se queda la gráfica; de los hidratos, todo menos la carga (comida a comida).
    expect(CAPAS.find((c) => c.seccion === "gestion")?.desde).toBe('[data-bloque="plan-de-ritmo"]');
    expect(CAPAS.find((c) => c.seccion === "nutricion")?.solo).toBe('[data-bloque="carga"]');
  });

  it("cada línea sale de los datos de la fila", () => {
    const r = resumenesDeLasCapas(fila, 2);
    expect(r.logistica?.resumen).toBe("salida 08:30 · dorsal en FIBES · consigna en Avenida Santiago Montoto");
    expect(r.prueba?.resumen).toBe("Maratón · cortes: 6 h desde la salida del último corredor");
    expect(r.recorrido?.resumen).toBe("2 mapas");
    expect(r.dias_previos?.resumen).toBe("afinamiento desde el 31 ene · carga desde el 19 feb");
    expect(r.material?.resumen).toBe("9 cosas que llevar");
    expect(r.tiempo?.resumen).toBe("amanecer 08:06 · llegada hacia las 12:09");
    expect(r.entorno?.resumen).toMatch(/^\d+ alojamientos?, \d+ supermercados? y \d+ farmacias?$/);
    expect(r[CAPA_DE_LA_COMPRA]).toEqual({ etiqueta: "Para comprar lo que te falta", resumen: expect.stringMatching(/^\d supermercados?, el más cerca a \d+ m$/) });
    expect(r[CAPA_DE_LAS_FUENTES]?.etiqueta).toBe("Fuentes");
    // Sin mapas, «El recorrido» no lleva línea.
    expect(resumenesDeLasCapas(fila).recorrido).toBeUndefined();
  });

  it("las de dentro de una sección llevan su etiqueta: lo que hay plegado", () => {
    const r = resumenesDeLasCapas(conPlanDeRitmo(fila));
    expect(r.gestion?.etiqueta).toBe("Tus pasos");
    expect(r.gestion?.resumen).toMatch(/^meta hacia las \d\d:\d\d$/);
    expect(r.nutricion?.etiqueta).toBe("Carga de hidratos, desayuno y cafeína");
  });

  it("sin plan ni carrera, nada", () => {
    expect(resumenesDeLasCapas({ ...fila, cifras: null } as unknown as InformeDeCarrera)).toEqual({});
  });

  it("la hoja pliega solo en pantalla, lo de la lista y nada más", () => {
    const css = cssDeLasCapas(".x[data-capas]");
    expect(css.startsWith("@media screen{")).toBe(true);
    for (const { seccion } of CAPAS) expect(css).toContain(`section[data-seccion="${seccion}"]:not([data-capa-abierta]) > .cuerpo`);
    expect(css).not.toContain('"dia_d"');
    expect(css).toContain('section[data-seccion="nutricion"]:not([data-capa-abierta]) > .cuerpo > [data-bloque="carga"],');
    expect(css).toContain('[data-bloque="plan-de-ritmo"] ~ :not([data-capa-fila])');
  });

  it("los formatos cortos", () => {
    expect(fechaCorta("2027-01-31")).toBe("31 ene");
    expect(fechaCorta("nada")).toBeNull();
    expect(sitioCorto("Avenida Santiago Montoto, Puerto de Sevilla (junto al Acuario)")).toBe("Avenida Santiago Montoto");
    expect(sitioCorto("FIBES (Palacio)")).toBe("FIBES");
    expect(enumerar(["a"])).toBe("a");
    expect(enumerar(["a", "b", "c"])).toBe("a, b y c");
  });
});
