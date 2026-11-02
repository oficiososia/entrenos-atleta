import { describe, expect, it } from "vitest";

import { calorDelDia } from "./calor-del-dia";
import type { FranjaHoraria } from "./prevision-del-dia";

const franja = (h: number, wbgt: number | null, confianzaBaja = false): FranjaHoraria => ({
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
  wbgt: wbgt == null ? null : { c: wbgt, confianzaBaja },
});
const dia = (w: (h: number) => number | null, baja = false) => Array.from({ length: 24 }, (_, h) => franja(h, w(h), baja));

describe("calorDelDia", () => {
  it("noviembre (nada pasa de 15): no ocupa sitio", () => {
    expect(calorDelDia(dia(() => 9), null)).toBeNull();
  });
  it("un día de julio: las horas útiles, con las que pasan del umbral marcadas", () => {
    const c = calorDelDia(dia((h) => (h >= 12 && h < 19 ? 24.25 : 14)), null)!;
    expect(c.horas).toHaveLength(16);
    expect(c.horas.find((x) => x.hora === "13")).toMatchObject({ wbgt: "24,3", aviso: true });
    expect(c.horas.find((x) => x.hora === "08")!.aviso).toBe(false);
    expect(c.umbralC).toBe(15);
    expect(c.texto).toBe("De 12 a 19");
  });
  it("calor solo de noche (fuera de 6-22) no cuenta", () => {
    expect(calorDelDia(dia((h) => (h < 6 ? 20 : 10)), null)).toBeNull();
  });
  it("la confianza baja de wbgt.ts se arrastra", () => {
    expect(calorDelDia(dia(() => 20, true), null)!.confianzaBaja).toBe(true);
  });
});
