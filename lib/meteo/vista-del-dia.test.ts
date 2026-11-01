import { describe, expect, it } from "vitest";

import type { FranjaHoraria } from "./prevision-del-dia";
import { resumenDelDia } from "./resumen-del-dia";
import { etiquetasDelDia, vistaDelDia } from "./vista-del-dia";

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
const franjas = Array.from({ length: 24 }, (_, h) => franja(h));

describe("etiquetasDelDia", () => {
  it("lunes = 0, como el resto de la app", () => {
    expect(etiquetasDelDia("2026-11-02")).toEqual({ i: 0, corta: "L 2", larga: "Lunes 2" });
    expect(etiquetasDelDia("2026-11-01")).toEqual({ i: 6, corta: "D 1", larga: "Domingo 1" });
  });
});

describe("vistaDelDia", () => {
  const base = { fecha: "2026-11-03", franjas, luz, resumen: resumenDelDia("2026-11-03", franjas)! };

  it("otro día: su título, sin «ahora», con amanecer y atardecer y la mejor hora de cada sesión", () => {
    const d = vistaDelDia({
      ...base,
      hoy: "2026-11-01",
      ahoraIso: null,
      sesiones: [{ titulo: "Carrera · Rodaje", duracionS: 3600, esCarrera: true }],
    });
    expect(d.titulo).toBe("Martes 3 de noviembre");
    expect(d.ahora).toBeNull();
    expect(d.luz).toEqual({ amanecer: "7:46", atardecer: "18:08" });
    expect(d.mejores).toHaveLength(1);
    expect(d.grafica!.bandas).toHaveLength(1);
    expect(d.lectura).toBe("Seco todo el día");
    // Las horas útiles, como la comparativa: de la franja de las 6 a la de las 21 (hasta las 22).
    expect(d.grafica!.horas.map((h) => h.horaLocal)).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
    expect(d.grafica!.horas.filter((h) => h.noche).map((h) => h.horaLocal)).toEqual([6, 7, 18, 19, 20, 21]);
  });

  it("hoy: «Hoy, …» y la temperatura de la hora en curso", () => {
    const d = vistaDelDia({ ...base, hoy: "2026-11-03", ahoraIso: "2026-11-03T11:30:00.000Z", sesiones: [] });
    expect(d.titulo).toBe("Hoy, martes 3 de noviembre");
    expect(d.ahora).toEqual({ temperaturaC: franjas[12].temperaturaC, icono: "sol-nubes" });
    expect(d.mejores).toEqual([]);
    // Hoy, solo lo que queda: empieza en la hora en curso.
    expect(d.grafica!.horas[0].horaLocal).toBe(12);
  });
});
