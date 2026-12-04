import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { indiceDelPlan, seccionesDelPapel } from "@/lib/preparacion-carrera/indice-del-plan";
import type { FotoDeLaCarrera, InformeDeCarrera, SeccionDelInforme } from "@/lib/preparacion-carrera/modelo";
import { conPlanDeRitmo } from "@/lib/preparacion-carrera/muestra-con-ritmo";

import FILA from "./informe-impreso.fila-con-ocultas.json";
import { IndiceDelPlan } from "./indice-del-plan";
import { InformeImpreso } from "./informe-impreso";
import { hayLogisticaQuePintar } from "./logistica-del-informe";

/**
 * El índice visual de la web (4-dic): sus números son los del contador de CSS que numera los
 * títulos del papel en pantalla; por eso `seccionesDelPapel` tiene que dar EXACTAMENTE el orden
 * de los `h2` que pinta el papel, con secciones ocultas y sin ellas.
 */
const base = FILA as unknown as InformeDeCarrera;
const visibles = (i: InformeDeCarrera): InformeDeCarrera => ({ ...i, secciones: (i.secciones as SeccionDelInforme[]).map((s) => ({ ...s, visible: true })) });
const ordenPintado = (i: InformeDeCarrera) => [...renderToStaticMarkup(<InformeImpreso informe={i} />).matchAll(/<h2 id="sec-([a-z_]+)"/g)].map((m) => m[1]);
const opciones = (i: InformeDeCarrera) => ({ mapas: 0, conLogistica: hayLogisticaQuePintar(i.entradas.carrera as FotoDeLaCarrera, i.entradas.entorno) });

describe("el índice del plan: los mismos números que los títulos del papel", () => {
  for (const [nombre, informe] of [
    ["con secciones ocultas", base],
    ["todo visible", visibles(base)],
    ["con plan de ritmo", visibles(conPlanDeRitmo(base))],
  ] as const) {
    it(`${nombre}: el orden de las secciones es el de los h2 pintados`, () => {
      expect(seccionesDelPapel(informe, opciones(informe))).toEqual(ordenPintado(informe));
    });
  }

  it("cada entrada lleva el número de su sección y una cifra de un vistazo", () => {
    const informe = visibles(conPlanDeRitmo(base));
    const orden = ordenPintado(informe);
    const entradas = indiceDelPlan(informe, opciones(informe));
    expect(entradas.length).toBeGreaterThan(3);
    for (const e of entradas) expect(e.n).toBe(orden.indexOf(e.clave) + 1);
    expect(entradas.find((e) => e.clave === "gestion")?.dato).toMatch(/\d:\d\d/);
    expect(entradas.find((e) => e.clave === "nutricion")?.dato).toMatch(/^\d+–\d+ g$/);
    expect(entradas.find((e) => e.clave === "nutricion")?.detalle).toMatch(/^de hidratos por hora/);
    const html = renderToStaticMarkup(<IndiceDelPlan entradas={entradas} />);
    for (const e of entradas) expect(html).toContain(`href="#sec-${e.clave}"`);
  });
});
