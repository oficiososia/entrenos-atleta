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
});
