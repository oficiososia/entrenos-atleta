import { describe, expect, it } from "vitest";

import FILA from "@/components/preparacion-carrera/informe-impreso.fila-con-ocultas.json";

import { cifrasDelResumen, datosClaveDelInforme } from "./datos-clave-del-informe";
import type { InformeDeCarrera, SeccionDelInforme } from "./modelo";

const informe = FILA as unknown as InformeDeCarrera;
const secciones = informe.secciones as SeccionDelInforme[];
const todoVisible = secciones.map((s) => ({ ...s, visible: true }));

describe("datosClaveDelInforme", () => {
  it("con todo visible: el tiempo final y el ritmo de «Ritmo y estrategia»", () => {
    const d = datosClaveDelInforme({ ...informe, secciones: todoVisible })!;
    const k = d.datos.map((x) => x.k);
    expect(k).toContain("Tiempo final");
    expect(k).toContain("Ritmo");
    // Sin los «:00» de una marca por Riegel: al minuto (QA 4-dic, `fmtTiempoFinal`).
    expect(d.datos.find((x) => x.k === "Tiempo final")!.v).toBe("3:39–3:49");
    expect(d.carrera.length).toBeGreaterThan(0);
  });

  it("con «Ritmo y estrategia» oculta no enseña ni su tiempo final ni su ritmo", () => {
    const d = datosClaveDelInforme(informe)!;
    const todo = JSON.stringify(d);
    expect(todo).not.toContain("3:39");
    expect(d.datos.map((x) => x.k)).not.toContain("Ritmo");
  });

  it("sin plan, nada", () => {
    expect(datosClaveDelInforme({ ...informe, cifras: null } as unknown as InformeDeCarrera)).toBeNull();
  });
});

describe("cifrasDelResumen (el arranque del informe)", () => {
  it("con todo visible: tres grandes (tiempo final, ritmo, hidratos) y la bebida en pequeño", () => {
    const r = cifrasDelResumen({ ...informe, secciones: todoVisible })!;
    expect(r.grandes.map((x) => x.k)).toEqual(["Tiempo final", "Ritmo", "Hidratos en carrera"]);
    expect(r.grandes[0]!.v).toBe("3:39–3:49");
    // El rango ya dice el margen: sin «±» debajo que lo repita (QA 4-dic).
    expect(r.grandes[0]!.detalle).toBeUndefined();
    expect(r.pequenas.map((x) => x.k)).toContain("Bebida");
  });

  it("con «Ritmo y estrategia» oculta: la duración en vez del tiempo final y sin ritmo", () => {
    const r = cifrasDelResumen(informe)!;
    expect(JSON.stringify(r)).not.toContain("3:39");
    expect(r.grandes.map((x) => x.k)).not.toContain("Ritmo");
    expect(r.grandes[0]!.k).toMatch(/^Duración/);
  });

  it("lo mismo que la columna fija: el tiempo final y el ritmo, con el mismo valor (un concepto, un sitio)", () => {
    const d = datosClaveDelInforme({ ...informe, secciones: todoVisible })!;
    const r = cifrasDelResumen({ ...informe, secciones: todoVisible })!;
    for (const k of ["Tiempo final", "Ritmo"]) expect(d.datos.find((x) => x.k === k)).toEqual(r.grandes.find((g) => g.k === k));
  });
});
