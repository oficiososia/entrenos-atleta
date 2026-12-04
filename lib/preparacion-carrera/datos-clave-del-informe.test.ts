import { describe, expect, it } from "vitest";

import FILA from "@/components/preparacion-carrera/informe-impreso.fila-con-ocultas.json";

import { bebidaYSodio, cifrasDelResumen, datosClaveDelInforme } from "./datos-clave-del-informe";
import type { InformeDeCarrera, SeccionDelInforme } from "./modelo";

const informe = FILA as unknown as InformeDeCarrera;
const secciones = informe.secciones as SeccionDelInforme[];
const todoVisible = secciones.map((s) => ({ ...s, visible: true }));

describe("datosClaveDelInforme", () => {
  it("con todo visible: el tiempo final y el ritmo de «Tu plan de ritmo»", () => {
    const d = datosClaveDelInforme({ ...informe, secciones: todoVisible })!;
    const k = d.datos.map((x) => x.k);
    expect(k).toContain("Tiempo final");
    expect(k).toContain("Ritmo");
    // Sin los «:00» de una marca por Riegel: al minuto (QA 4-dic, `fmtTiempoFinal`).
    expect(d.datos.find((x) => x.k === "Tiempo final")!.v).toBe("3:39–3:49");
    expect(d.carrera.length).toBeGreaterThan(0);
  });

  it("con «Tu plan de ritmo» oculta no enseña ni su tiempo final ni su ritmo", () => {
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
  it("con todo visible: TRES cifras y ninguna más (mejora 8): el tiempo con su ritmo, los hidratos por hora y la salida", () => {
    const r = cifrasDelResumen({ ...informe, secciones: todoVisible })!;
    expect(r.grandes.map((x) => x.k)).toEqual(["Tu tiempo", "Hidratos en carrera", "Salida"]);
    expect(r.grandes[0]!.v).toBe("3:39–3:49");
    // El ritmo va con el tiempo, debajo; el rango ya dice el margen: sin «±» (QA 4-dic).
    expect(r.grandes[0]!.detalle).toMatch(/\/km$/);
    expect(r.grandes[1]!.detalle).toMatch(/^de hidratos por hora/);
    expect(r.grandes[2]!.v).toMatch(/^\d\d:\d\d$/);
    expect(JSON.stringify(r)).not.toContain("Bebida");
  });

  it("con «Tu plan de ritmo» oculta: la duración en vez del tiempo final y sin ritmo", () => {
    const r = cifrasDelResumen(informe)!;
    expect(JSON.stringify(r)).not.toContain("3:39");
    expect(JSON.stringify(r)).not.toContain("/km");
    expect(r.grandes[0]!.k).toMatch(/^Duración/);
    expect(r.grandes.length).toBeLessThanOrEqual(3);
  });

  it("lo mismo que la columna fija: el tiempo final, el ritmo y la salida, con el mismo valor (un concepto, un sitio)", () => {
    const d = datosClaveDelInforme({ ...informe, secciones: todoVisible })!;
    const r = cifrasDelResumen({ ...informe, secciones: todoVisible })!;
    expect(r.grandes[0]!.v).toBe(d.datos.find((x) => x.k === "Tiempo final")!.v);
    expect(r.grandes[0]!.detalle).toBe(d.datos.find((x) => x.k === "Ritmo")!.v);
    expect(r.grandes[2]!.v).toBe(d.datos.find((x) => /salida/i.test(x.k))!.v);
  });
});

describe("bebidaYSodio (en «Comer y beber», no arriba)", () => {
  it("la bebida dice qué hacer", () => {
    expect(bebidaYSodio(informe.cifras!).map((x) => x.k)).toContain("Bebida");
  });
});
