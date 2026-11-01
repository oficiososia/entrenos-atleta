import { describe, expect, it } from "vitest";

import { graficaDelDia, LLUVIA_MINIMA_DE_ESCALA_MM } from "./grafica-del-dia";
import { mejorHora } from "./mejor-hora";
import type { FranjaHoraria } from "./prevision-del-dia";

const luz = { amanecerUtc: "2026-11-03T06:46:00.000Z", atardecerUtc: "2026-11-03T17:08:00.000Z" };
function franja(h: number, extra: Partial<FranjaHoraria> = {}): FranjaHoraria {
  return {
    inicioUtc: new Date(Date.UTC(2026, 10, 2, 23 + h)).toISOString(),
    horaLocal: h,
    temperaturaC: 5 + Math.max(0, 10 - Math.abs(15 - h)),
    vientoKmh: 10,
    vientoDirGrados: 315,
    rachaKmh: 20,
    probLluviaPct: 0,
    lluviaMm: 0,
    codigoTiempo: 1,
    deDia: h >= 8 && h < 18,
    ...extra,
  };
}
const dia = (f: (h: number) => Partial<FranjaHoraria> = () => ({})) => Array.from({ length: 24 }, (_, h) => franja(h, f(h)));

describe("graficaDelDia", () => {
  it("la noche, el amanecer y el atardecer, en franjas", () => {
    const g = graficaDelDia(dia(), luz, null)!;
    expect(g.marcasDeLuz.map((m) => [m.tipo, m.hora])).toEqual([
      ["amanecer", "7:46"],
      ["atardecer", "18:08"],
    ]);
    expect(g.noche[0].desde).toBe(0);
    expect(g.noche[0].hasta).toBeCloseTo(7 + 46 / 60);
    expect(g.noche[1].hasta).toBe(24);
  });

  it("sin luz, la noche sale de `deDia`", () => {
    const g = graficaDelDia(dia(), null, null)!;
    expect(g.noche).toEqual([
      { desde: 0, hasta: 8 },
      { desde: 18, hasta: 24 },
    ]);
  });

  it("la flecha apunta hacia donde VA el viento (del noroeste → hacia el sureste)", () => {
    const g = graficaDelDia(dia(), luz, null)!;
    expect(g.horas[0].flechaGrados).toBe(135);
    expect(g.horas[0].cardinal).toBe("noroeste");
  });

  it("la escala de la lluvia no baja de 2 mm", () => {
    expect(graficaDelDia(dia((h) => (h === 14 ? { lluviaMm: 0.4, probLluviaPct: 60 } : {})), luz, null)!.lluviaTopeMm).toBe(
      LLUVIA_MINIMA_DE_ESCALA_MM,
    );
    expect(graficaDelDia(dia((h) => (h === 14 ? { lluviaMm: 3.5 } : {})), luz, null)!.lluviaTopeMm).toBe(3.5);
  });

  it("la banda de la mejor hora, en franjas", () => {
    const franjas = dia();
    const m = mejorHora(franjas, luz, null, { titulo: "Carrera · Rodaje", duracionS: 7200, esCarrera: true });
    const g = graficaDelDia(franjas, luz, null, [m])!;
    expect(g.bandas).toEqual([{ desde: 8, hasta: 10, estado: "buena", titulo: "Carrera · Rodaje" }]);
  });

  it("la descripción dice lo que se ve", () => {
    const g = graficaDelDia(dia((h) => (h === 14 ? { lluviaMm: 1.2, probLluviaPct: 60 } : {})), luz, "2026-11-03T11:30:00.000Z")!;
    expect(g.descripcion).toBe(
      "Temperatura de 5 a 15 grados, máxima a las 15; lluvia hasta 60 % a las 14, 1,2 mm en el día; viento hasta 10 km/h del noroeste, rachas de 20; amanece a las 7:46; anochece a las 18:08.",
    );
    expect(g.ahora).toBeCloseTo(12.5);
  });

  it("cada hora sabe si es de noche, si ya pasó, si es seca, si sopla fuerte y si cae en la mejor hora", () => {
    const franjas = dia((h) => (h === 14 ? { lluviaMm: 1.2, probLluviaPct: 60 } : h === 16 ? { vientoKmh: 22 } : {}));
    const m = mejorHora(franjas, luz, null, { titulo: "Carrera · Rodaje", duracionS: 7200, esCarrera: true });
    const g = graficaDelDia(franjas, luz, "2026-11-03T11:30:00.000Z", [m])!;
    // Amanece a las 7:46: la de 7 a 8 (medio 7:30) es de noche; la de 8, de día; la de 18 (medio 18:30), de noche.
    expect(g.horas.filter((h) => h.noche).map((h) => h.horaLocal)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 18, 19, 20, 21, 22, 23]);
    // Ahora son las 12:30: han terminado de la 0 a la 11.
    expect(g.horas.filter((h) => h.pasada)).toHaveLength(12);
    expect(g.horas[14]).toMatchObject({ llueve: true, seca: false });
    expect(g.horas[13]).toMatchObject({ llueve: false, seca: true });
    expect(g.horas[16].vientoFuerte).toBe(true);
    expect(g.horas[15].vientoFuerte).toBe(false);
    expect(g.horas.filter((h) => h.banda === "buena").map((h) => h.horaLocal)).toEqual([8, 9]);
  });
});
