import { describe, expect, it } from "vitest";

import type { MejorHora } from "./mejor-hora";
import type { FranjaHoraria } from "./prevision-del-dia";
import { iconoDeLaFranja, tiraDeHoras } from "./tira-de-horas";

// 2-nov-2026 (lunes) en Madrid es UTC+1: la franja de las h locales empieza a las h-1 UTC.
function franja(dia: number, h: number, extra: Partial<FranjaHoraria> = {}): FranjaHoraria {
  return {
    inicioUtc: new Date(Date.UTC(2026, 10, dia, h - 1)).toISOString(),
    horaLocal: h,
    temperaturaC: 10 + h / 2,
    vientoKmh: 10,
    vientoDirGrados: 0,
    rachaKmh: 15,
    probLluviaPct: 0,
    lluviaMm: 0,
    codigoTiempo: 1,
    deDia: h >= 8 && h < 18,
    ...extra,
  };
}
const lunes = Array.from({ length: 24 }, (_, h) => franja(2, h));
const martes = Array.from({ length: 24 }, (_, h) => franja(3, h));
const luzL = { amanecerUtc: "2026-11-02T06:45:00.000Z", atardecerUtc: "2026-11-02T17:10:00.000Z" };
const luzM = { amanecerUtc: "2026-11-03T06:46:00.000Z", atardecerUtc: "2026-11-03T17:09:00.000Z" };

const horas = (t: ReturnType<typeof tiraDeHoras>) => t.filter((e) => e.tipo === "hora");

describe("tiraDeHoras", () => {
  it("otro día: 24 horas desde las 6, cruzando al siguiente, con el amanecer y el atardecer en su sitio", () => {
    const t = tiraDeHoras({ franjas: [...lunes, ...martes], luces: [luzL, luzM], ahoraIso: null });
    expect(horas(t)).toHaveLength(24);
    expect(horas(t)[0]).toMatchObject({ etiqueta: "06" });
    expect(horas(t).at(-1)).toMatchObject({ etiqueta: "05" });
    // Sin el día siguiente (el último de la previsión), hasta las 23.
    expect(horas(tiraDeHoras({ franjas: lunes, luces: [luzL], ahoraIso: null }))).toHaveLength(18);
    const i = t.findIndex((e) => e.tipo === "luz" && e.que === "amanecer");
    expect(t[i - 1]).toMatchObject({ tipo: "hora", etiqueta: "07" });
    expect(t[i]).toMatchObject({ hora: "7:45", nombre: "Amanece a las 7:45" });
    expect(t.find((e) => e.tipo === "luz" && e.que === "atardecer")).toMatchObject({ hora: "18:10" });
  });

  it("hoy: de «Ahora» a 24 horas, cruzando la medianoche con el día", () => {
    const t = tiraDeHoras({ franjas: [...lunes, ...martes], luces: [luzL, luzM], ahoraIso: "2026-11-02T14:20:00.000Z" });
    const h = horas(t);
    expect(h).toHaveLength(24);
    expect(h[0]).toMatchObject({ etiqueta: "Ahora" });
    expect(h.find((e) => e.clave === martes[0].inicioUtc)).toMatchObject({ etiqueta: "Mar" });
    // El atardecer de hoy (18:10) y el amanecer de mañana (7:46) entran; el amanecer de hoy, que ya pasó, no.
    expect(t.filter((e) => e.tipo === "luz").map((e) => e.tipo === "luz" && e.hora)).toEqual(["18:10", "7:46"]);
  });

  it("el % de lluvia y el icono de lluvia, solo si la franja no es seca", () => {
    const mojada = franja(2, 10, { codigoTiempo: 63, probLluviaPct: 70, lluviaMm: 1.2 });
    const casiSeca = franja(2, 11, { codigoTiempo: 51, probLluviaPct: 20, lluviaMm: 0 });
    const t = horas(tiraDeHoras({ franjas: [mojada, casiSeca], luces: [], ahoraIso: null }));
    expect(t).toHaveLength(2);
    expect(t[0]).toMatchObject({ llueve: true, probLluviaPct: 70, icono: "lluvia" });
    expect(t[1]).toMatchObject({ llueve: false, probLluviaPct: null, icono: "nubes" });
    expect(iconoDeLaFranja(casiSeca)).toBe("nubes");
  });

  it("marca las horas de la mejor hora", () => {
    const m: MejorHora = {
      titulo: "Rodaje",
      estado: "buena",
      desde: 11,
      hasta: 13,
      desdeUtc: lunes[11].inicioUtc,
      hastaUtc: lunes[13].inicioUtc,
      detalle: "mejor de 11 a 13",
      texto: "Rodaje: mejor de 11 a 13",
    };
    const t = horas(tiraDeHoras({ franjas: lunes, luces: [], ahoraIso: null, mejores: [m] }));
    expect(t.filter((e) => e.tipo === "hora" && e.mejor === "buena").map((e) => e.tipo === "hora" && e.etiqueta)).toEqual(["11", "12"]);
    expect(t[0]).toMatchObject({ etiqueta: "06" });
  });
});
