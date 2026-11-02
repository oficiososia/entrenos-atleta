import { describe, expect, it } from "vitest";

import { consejoDeRitmo } from "./consejo-de-ritmo";
import type { MejorHora } from "./mejor-hora";
import type { FranjaHoraria } from "./prevision-del-dia";

const franja = (h: number, wbgt: number): FranjaHoraria => ({
  inicioUtc: new Date(Date.UTC(2026, 6, 14, h - 2)).toISOString(),
  horaLocal: h,
  temperaturaC: 30,
  vientoKmh: 5,
  vientoDirGrados: 0,
  rachaKmh: 10,
  probLluviaPct: 0,
  lluviaMm: 0,
  codigoTiempo: 0,
  deDia: true,
  wbgt: { c: wbgt, confianzaBaja: false },
});
const dia = (w: number) => Array.from({ length: 24 }, (_, h) => franja(h, h >= 11 && h < 13 ? w : 10));
const mejor = (franjas: FranjaHoraria[]): MejorHora => ({
  titulo: "Carrera · Rodaje",
  estado: "buena",
  desde: 11,
  hasta: 13,
  desdeUtc: franjas[11].inicioUtc,
  hastaUtc: franjas[13].inicioUtc,
  detalle: "mejor de 11 a 13",
  texto: "Carrera · Rodaje: mejor de 11 a 13",
});
const continua = { esCarrera: true, ritmoObjetivoSKm: 300, esContinua: true };

describe("consejoDeRitmo (la regla de «Hoy», en cristiano)", () => {
  it("con calor y ritmo de un tramo: las dos cifras, sin WBGT", () => {
    const f = dia(25);
    // 10 grados por encima de 15 × 0,35 % = 3,5 %: 5:00 → 5:11.
    expect(consejoDeRitmo(f, mejor(f), continua, true)).toBe(
      "Hoy puedes ir más lento: en lugar de a 5:00, a 5:11, por la temperatura a esas horas.",
    );
  });
  it("sin ritmo objetivo (o con tramos), la frase sin cifras", () => {
    const f = dia(25);
    expect(consejoDeRitmo(f, mejor(f), { ...continua, ritmoObjetivoSKm: null }, false)).toBe(
      "Puedes ir algo más lento de lo que marca tu plan, por la temperatura a esas horas.",
    );
    expect(consejoDeRitmo(f, mejor(f), { ...continua, esContinua: false }, false)).toMatch(/^Puedes ir algo más lento/);
  });
  it("dentro del rango óptimo, nada; y nada si no es carrera", () => {
    const f = dia(12);
    expect(consejoDeRitmo(f, mejor(f), continua, true)).toBeNull();
    const g = dia(25);
    expect(consejoDeRitmo(g, mejor(g), { ...continua, esCarrera: false }, true)).toBeNull();
  });
  it("mira el peor calor de la ventana de la mejor hora, no el de otras horas", () => {
    const f = dia(12).map((x, h) => (h === 16 ? franja(16, 30) : x));
    expect(consejoDeRitmo(f, mejor(f), continua, true)).toBeNull();
  });
});
