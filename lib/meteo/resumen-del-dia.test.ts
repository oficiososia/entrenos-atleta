import { describe, expect, it } from "vitest";

import type { FranjaHoraria } from "./prevision-del-dia";
import { etiquetaDelResumen, resumenDelDia, vientoCorto } from "./resumen-del-dia";

/** Un día de Madrid en invierno (UTC+1): 24 franjas desde las 23:00 UTC del 1-nov. */
function franja(h: number, extra: Partial<FranjaHoraria> = {}): FranjaHoraria {
  return {
    inicioUtc: new Date(Date.UTC(2026, 10, 1, 23 + h)).toISOString(),
    horaLocal: h,
    temperaturaC: h >= 6 && h <= 15 ? 4 + (h - 6) : 4,
    vientoKmh: 8,
    vientoDirGrados: 45,
    rachaKmh: 12,
    probLluviaPct: 0,
    lluviaMm: 0,
    codigoTiempo: 0,
    deDia: h >= 8 && h < 18,
    ...extra,
  };
}
const dia = (f: (h: number) => Partial<FranjaHoraria> = () => ({})) =>
  Array.from({ length: 24 }, (_, h) => franja(h, f(h)));

describe("resumenDelDia", () => {
  it("día seco: sol (nunca luna), máx/mín de las 24 h, 0 %, sin viento", () => {
    const r = resumenDelDia("2026-11-02", dia())!;
    expect(r).toMatchObject({ icono: "sol", maxC: 13, minC: 4, probLluviaPct: 0, llueve: false, viento: null });
  });

  it("la mínima y la máxima son del día entero, aunque caigan de madrugada", () => {
    const r = resumenDelDia("2026-11-02", dia((h) => (h === 4 ? { temperaturaC: -2 } : h === 23 ? { temperaturaC: 20 } : {})))!;
    expect(r.minC).toBe(-2);
    expect(r.maxC).toBe(20);
  });

  it("lluvia SOLO de madrugada (03:00 al 80 %): el % del día NO la recoge", () => {
    const r = resumenDelDia("2026-11-02", dia((h) => (h === 3 ? { probLluviaPct: 80, lluviaMm: 2, codigoTiempo: 63 } : {})))!;
    expect(r.probLluviaPct).toBe(0);
    expect(r.llueve).toBe(false);
    expect(r.icono).toBe("sol");
  });

  it("lluvia a las 18: el % es el máximo de las útiles y el icono, el de la peor franja", () => {
    const r = resumenDelDia(
      "2026-11-02",
      dia((h) =>
        h === 18 ? { probLluviaPct: 60, lluviaMm: 1.1, codigoTiempo: 61 } : h === 17 ? { probLluviaPct: 25, codigoTiempo: 3 } : {},
      ),
    )!;
    expect(r.probLluviaPct).toBe(60);
    expect(r.llueve).toBe(true);
    expect(r.icono).toBe("lluvia");
  });

  it("una franja SECA con código de llovizna (20 %) no pinta lluvia: nubes, como dice el %", () => {
    const r = resumenDelDia("2026-11-07", dia((h) => (h === 15 ? { probLluviaPct: 20, codigoTiempo: 51 } : {})))!;
    expect(r.icono).toBe("nubes");
    expect(r.llueve).toBe(false);
    expect(r.probLluviaPct).toBe(20);
  });

  it("hoy a las 19:20: solo cuenta lo que queda, como la tira", () => {
    const franjas = dia((h) => (h === 10 ? { probLluviaPct: 90, codigoTiempo: 61 } : {}));
    const r = resumenDelDia("2026-11-02", franjas, "2026-11-02T18:20:00.000Z")!;
    expect(r.probLluviaPct).toBe(0);
    expect(r.icono).toBe("sol");
  });

  it("probabilidades null: «sin dato», no 0 %; la lluvia en mm sí decide `llueve`", () => {
    const r = resumenDelDia("2026-11-02", dia((h) => ({ probLluviaPct: null, lluviaMm: h === 12 ? 1 : 0 })))!;
    expect(r.probLluviaPct).toBeNull();
    expect(r.llueve).toBe(true);
    expect(etiquetaDelResumen(r, "Lunes 2")).toContain("sin dato de lluvia");
  });

  it("día de 25 horas (25-oct-2026): máx/mín de las 25 y el % de las útiles", () => {
    const horas = [0, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
    const franjas = horas.map((h, i) =>
      franja(h, {
        inicioUtc: new Date(Date.UTC(2026, 9, 24, 22 + i)).toISOString(),
        temperaturaC: i === 3 ? -1 : 10,
        probLluviaPct: h === 9 ? 45 : 0,
      }),
    );
    const r = resumenDelDia("2026-10-25", franjas)!;
    expect(r.minC).toBe(-1);
    expect(r.probLluviaPct).toBe(45);
  });

  it("viento justo en el umbral (15 km/h) cuenta; 14,9 no", () => {
    expect(resumenDelDia("2026-11-02", dia((h) => (h === 14 ? { vientoKmh: 15, vientoDirGrados: 315 } : {})))!.viento).toEqual({
      kmh: 15,
      rachaKmh: null,
      dirGrados: 315,
    });
    expect(resumenDelDia("2026-11-02", dia((h) => (h === 14 ? { vientoKmh: 14.9 } : {})))!.viento).toBeNull();
  });

  it("rachas justo en el umbral (30) cuentan aunque la media sea floja; el viento de madrugada no", () => {
    const r = resumenDelDia("2026-11-02", dia((h) => (h === 9 ? { rachaKmh: 30 } : h === 2 ? { vientoKmh: 40 } : {})))!;
    expect(r.viento).toEqual({ kmh: 8, rachaKmh: 30, dirGrados: 45 });
    expect(vientoCorto(r.viento!)).toBe("30");
  });

  it("sin franjas → null", () => {
    expect(resumenDelDia("2026-11-02", [])).toBeNull();
  });
});

describe("etiquetaDelResumen", () => {
  it("dice el día entero", () => {
    const r = resumenDelDia("2026-11-03", dia((h) => (h === 12 ? { vientoKmh: 22, rachaKmh: 41, vientoDirGrados: 45 } : {})))!;
    expect(etiquetaDelResumen(r, "Martes 3")).toBe(
      "Martes 3: soleado, máxima 13, mínima 4, lluvia 0 %, viento del noreste 22 km/h, rachas de 41",
    );
  });
});
