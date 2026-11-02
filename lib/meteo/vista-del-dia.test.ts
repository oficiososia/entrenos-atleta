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

  it("otro día: su título, el cielo del día en palabras, sus 24 horas y la mejor hora de cada sesión", () => {
    const d = vistaDelDia({
      ...base,
      hoy: "2026-11-01",
      ahoraIso: null,
      sesiones: [{ titulo: "Carrera · Rodaje", duracionS: 3600, esCarrera: true }],
    });
    expect(d.titulo).toBe("Martes 3 de noviembre");
    expect(d.ahora).toBeNull();
    expect(d.estado).toBe("Intervalos de nubes");
    expect(d.cielo).toEqual({ estado: "nubes", momento: "dia" });
    expect(d.luz).toEqual({ amanecer: "7:46", atardecer: "18:08", sol: null });
    expect(d.sesiones).toHaveLength(1);
    expect(d.sesiones[0].mejor.estado).toBe("buena");
    // Noviembre, sin calor: ningún consejo de ritmo.
    expect(d.sesiones[0].consejo).toBeNull();
    expect(d.lectura).toBe("Seco todo el día");
    // Sin día siguiente: de las 6 a las 23.
    expect(d.tira.filter((e) => e.tipo === "hora")).toHaveLength(18);
    expect(d.tira.filter((e) => e.tipo === "luz")).toHaveLength(2);
    expect(d.viento).toMatchObject({ kmh: 10, rachaKmh: 20, cardinal: "noroeste", deAhora: false });
    expect(d.lluviaMm).toBe(0);
    expect(d.calor).toBeNull();
  });

  it("hoy: «Hoy, …», la hora en curso en palabras y la tira desde «Ahora» hasta el día siguiente", () => {
    const d = vistaDelDia({
      ...base,
      hoy: "2026-11-03",
      ahoraIso: "2026-11-03T11:30:00.000Z",
      sesiones: [],
      siguiente: { franjas: franjas.map((f) => ({ ...f, inicioUtc: new Date(Date.parse(f.inicioUtc) + 86_400_000).toISOString() })), luz: null },
    });
    expect(d.titulo).toBe("Hoy, martes 3 de noviembre");
    expect(d.ahora).toEqual({ temperaturaC: franjas[12].temperaturaC, icono: "sol-nubes" });
    expect(d.estado).toBe("Casi despejado");
    expect(d.cielo.momento).toBe("dia");
    expect(d.luz!.sol).toBeGreaterThan(0.4);
    const horas = d.tira.filter((e) => e.tipo === "hora");
    expect(horas).toHaveLength(24);
    expect(horas[0]).toMatchObject({ etiqueta: "Ahora" });
    expect(d.viento!.deAhora).toBe(true);
  });

  it("los mm del día cuentan solo las horas que no son secas (hoy, las que quedan)", () => {
    const mojadas = franjas.map((f) => (f.horaLocal >= 14 && f.horaLocal < 17 ? { ...f, codigoTiempo: 63, probLluviaPct: 80, lluviaMm: 1.5 } : f));
    const r = resumenDelDia("2026-11-03", mojadas)!;
    const d = vistaDelDia({ ...base, franjas: mojadas, resumen: r, hoy: "2026-11-01", ahoraIso: null, sesiones: [] });
    expect(d.lluviaMm).toBeCloseTo(4.5);
    expect(d.lectura).toBe("Seco de 6 a 14 y de 17 a 22");
  });
});
