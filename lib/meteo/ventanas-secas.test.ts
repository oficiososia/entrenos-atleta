import { describe, expect, it } from "vitest";

import { esSeca, textoDeLaLectura, ventanasSecas, type FranjaParaSecar } from "./ventanas-secas";

/**
 * Un día de Madrid en invierno (UTC+1): 24 franjas desde las 23:00 UTC del día
 * anterior. `lluvia(h)` dice la probabilidad de la franja de las h locales.
 */
function dia(prob: (h: number) => number | null, mm: (h: number) => number | null = () => 0): FranjaParaSecar[] {
  return Array.from({ length: 24 }, (_, h) => ({
    inicioUtc: new Date(Date.UTC(2026, 10, 1, 23 + h)).toISOString(),
    horaLocal: h,
    probLluviaPct: prob(h),
    lluviaMm: mm(h),
  }));
}

describe("esSeca", () => {
  it("< 30 % y < 0,2 mm es seca; en el umbral, no", () => {
    expect(esSeca({ inicioUtc: "", horaLocal: 8, probLluviaPct: 29, lluviaMm: 0.1 })).toBe(true);
    expect(esSeca({ inicioUtc: "", horaLocal: 8, probLluviaPct: 30, lluviaMm: 0 })).toBe(false);
    expect(esSeca({ inicioUtc: "", horaLocal: 8, probLluviaPct: 5, lluviaMm: 0.2 })).toBe(false);
  });

  it("sin probabilidad decide la lluvia; sin nada, no se sabe", () => {
    expect(esSeca({ inicioUtc: "", horaLocal: 8, probLluviaPct: null, lluviaMm: 0 })).toBe(true);
    expect(esSeca({ inicioUtc: "", horaLocal: 8, probLluviaPct: null, lluviaMm: 1.2 })).toBe(false);
    expect(esSeca({ inicioUtc: "", horaLocal: 8, probLluviaPct: null, lluviaMm: null })).toBeNull();
  });
});

describe("ventanasSecas", () => {
  it("todo seco → un solo mensaje, no 16 casillas", () => {
    const l = ventanasSecas(dia(() => 0), null);
    expect(l).toEqual({ tipo: "todo-seco", resto: false });
    expect(textoDeLaLectura(l)).toBe("Seco todo el día");
  });

  it("todo lluvia → se dice", () => {
    const l = ventanasSecas(dia(() => 90, () => 2), null);
    expect(l).toEqual({ tipo: "ninguna" });
    expect(textoDeLaLectura(l)).toBe("Sin horas secas");
  });

  it("la noche no cuenta: lluvia de madrugada y seco de 6 a 22 es «todo seco»", () => {
    const l = ventanasSecas(dia((h) => (h < 6 || h >= 22 ? 100 : 0)), null);
    expect(l.tipo).toBe("todo-seco");
  });

  it("lluvia solo a mediodía → dos ventanas", () => {
    const l = ventanasSecas(dia((h) => (h >= 12 && h < 15 ? 70 : 10)), null);
    expect(l).toEqual({ tipo: "ventanas", ventanas: [{ desde: 6, hasta: 12 }, { desde: 15, hasta: 22 }] });
    expect(textoDeLaLectura(l)).toBe("Seco de 6 a 12 y de 15 a 22");
  });

  it("tres ventanas se leen con comas y una «y»", () => {
    const l = ventanasSecas(dia((h) => (h === 9 || h === 14 ? 60 : 0)), null);
    expect(textoDeLaLectura(l)).toBe("Seco de 6 a 9, de 10 a 14 y de 15 a 22");
  });

  it("hoy a media tarde: solo lo que queda (no «seco de 7 a 9» a las 16:20)", () => {
    // 16:20 en Madrid (UTC+1) = 15:20 UTC.
    const ahora = "2026-11-02T15:20:00.000Z";
    const l = ventanasSecas(dia((h) => (h === 18 ? 80 : 0)), ahora);
    // La franja de 16 a 17 aún no ha terminado: cuenta.
    expect(l).toEqual({ tipo: "ventanas", ventanas: [{ desde: 16, hasta: 18 }, { desde: 19, hasta: 22 }] });
  });

  it("hoy, con todo lo que queda seco → «el resto del día»", () => {
    const l = ventanasSecas(dia(() => 0), "2026-11-02T15:20:00.000Z");
    expect(textoDeLaLectura(l)).toBe("Seco el resto del día");
  });

  it("hoy por la noche → no quedan horas", () => {
    expect(ventanasSecas(dia(() => 0), "2026-11-02T21:30:00.000Z")).toEqual({ tipo: "sin-horas" });
  });

  it("probabilidad null: decide la lluvia en mm", () => {
    const l = ventanasSecas(dia(() => null, (h) => (h >= 10 && h < 12 ? 1.5 : 0)), null);
    expect(l).toEqual({ tipo: "ventanas", ventanas: [{ desde: 6, hasta: 10 }, { desde: 12, hasta: 22 }] });
  });

  it("sin dato de ninguna franja → «sin dato», no «sin horas secas»", () => {
    expect(ventanasSecas(dia(() => null, () => null), null)).toEqual({ tipo: "sin-dato" });
  });

  it("una hora que falta en la serie corta la ventana", () => {
    const franjas = dia(() => 0).filter((f) => f.horaLocal !== 13);
    // Sin el hueco sería «todo seco»: con él, dos ventanas.
    const l = ventanasSecas(franjas, null);
    expect(l).toEqual({ tipo: "ventanas", ventanas: [{ desde: 6, hasta: 13 }, { desde: 14, hasta: 22 }] });
  });

  it("minHoras: un claro de una hora no cuenta si se piden dos", () => {
    const l = ventanasSecas(dia((h) => (h === 8 ? 0 : 90)), null, {
      probMaxPct: 30,
      lluviaMaxMm: 0.2,
      desdeHora: 6,
      hastaHora: 22,
      minHoras: 2,
    });
    expect(l).toEqual({ tipo: "ninguna" });
  });

  it("cambio de hora (25-oct-2026, 25 horas): las 2:00 dos veces no rompen nada", () => {
    // 25-oct-2026 en Madrid: de 00:00 CEST (22:00 UTC del 24) a 24:00 CET (23:00 UTC del 25).
    const horasLocales = [0, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
    const franjas: FranjaParaSecar[] = horasLocales.map((h, i) => ({
      inicioUtc: new Date(Date.UTC(2026, 9, 24, 22 + i)).toISOString(),
      horaLocal: h,
      probLluviaPct: h >= 8 && h < 10 ? 70 : 0,
      lluviaMm: 0,
    }));
    expect(franjas).toHaveLength(25);
    expect(ventanasSecas(franjas, null)).toEqual({
      tipo: "ventanas",
      ventanas: [{ desde: 6, hasta: 8 }, { desde: 10, hasta: 22 }],
    });
  });
});
