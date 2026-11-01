import { describe, expect, it } from "vitest";

import { MEJOR_HORA, mejorHora } from "./mejor-hora";
import type { FranjaHoraria } from "./prevision-del-dia";

// 3-nov-2026, Madrid (UTC+1). Luz de 7:46 a 18:08: franjas de luz de 8 a 17.
const luz = { amanecerUtc: "2026-11-03T06:46:00.000Z", atardecerUtc: "2026-11-03T17:08:00.000Z" };
function franja(h: number, extra: Partial<FranjaHoraria> = {}): FranjaHoraria {
  return {
    inicioUtc: new Date(Date.UTC(2026, 10, 2, 23 + h)).toISOString(),
    horaLocal: h,
    temperaturaC: 12,
    vientoKmh: 10,
    vientoDirGrados: 270,
    rachaKmh: 20,
    probLluviaPct: 0,
    lluviaMm: 0,
    codigoTiempo: 1,
    deDia: h >= 8 && h < 18,
    wbgt: { c: 10, confianzaBaja: false },
    ...extra,
  };
}
const dia = (f: (h: number) => Partial<FranjaHoraria> = () => ({})) => Array.from({ length: 24 }, (_, h) => franja(h, f(h)));
const rodaje = { titulo: "Carrera · Rodaje", duracionS: 3600, esCarrera: true };
const largo = { titulo: "Ciclismo · Rodaje largo", duracionS: 2.5 * 3600, esCarrera: false };

describe("mejorHora", () => {
  it("todo igual: la más temprana CON LUZ (no las 6, que es de noche)", () => {
    expect(mejorHora(dia(), luz, null, rodaje)).toMatchObject({ estado: "buena", desde: 8, hasta: 9, texto: "Carrera · Rodaje: mejor de 8 a 9" });
  });

  it("la ventana dura lo que la sesión, redondeado (2,5 h → 3 h)", () => {
    expect(mejorHora(dia(), luz, null, largo)).toMatchObject({ desde: 8, hasta: 11 });
  });

  it("sin duración, 1 h", () => {
    expect(mejorHora(dia(), luz, null, { ...rodaje, duracionS: null })).toMatchObject({ desde: 8, hasta: 9 });
  });

  it("evita la lluvia: con chubascos de 8 a 12, la primera seca", () => {
    const r = mejorHora(dia((h) => (h >= 8 && h < 12 ? { probLluviaPct: 70, lluviaMm: 1 } : {})), luz, null, largo);
    expect(r).toMatchObject({ estado: "buena", desde: 12, hasta: 15 });
  });

  it("menos viento manda (en escalones de 5 km/h): racha de 45 por la mañana → la tarde", () => {
    const r = mejorHora(dia((h) => (h < 13 ? { rachaKmh: 45 } : { rachaKmh: 18 })), luz, null, rodaje);
    expect(r).toMatchObject({ desde: 13, hasta: 14 });
  });

  it("dentro del mismo escalón de viento, la más temprana (19 frente a 16 km/h empatan)", () => {
    const r = mejorHora(dia((h) => (h === 8 ? { rachaKmh: 19 } : { rachaKmh: 16 })), luz, null, rodaje);
    expect(MEJOR_HORA.toleranciaVientoKmh).toBe(5);
    expect(r.desde).toBe(8);
  });

  it("carrera con calor: a igual viento, el menor WBGT", () => {
    const r = mejorHora(dia((h) => ({ wbgt: { c: h >= 12 && h < 16 ? 22 : 16, confianzaBaja: false } })), luz, null, {
      ...rodaje,
      duracionS: 2 * 3600,
    });
    expect(r).toMatchObject({ desde: 8, hasta: 10 });
    const tarde = mejorHora(dia((h) => ({ wbgt: { c: h < 14 ? 21 : 16, confianzaBaja: false } })), luz, null, rodaje);
    expect(tarde.desde).toBe(14);
  });

  it("en bici el calor no cuenta: la más temprana aunque haga más calor", () => {
    const r = mejorHora(dia((h) => ({ wbgt: { c: h < 14 ? 21 : 16, confianzaBaja: false } })), luz, null, { ...rodaje, esCarrera: false });
    expect(r.desde).toBe(8);
  });

  it("hoy: solo lo que queda (a las 13:20, desde la de 13)", () => {
    const r = mejorHora(dia(), luz, "2026-11-03T12:20:00.000Z", rodaje);
    expect(r.desde).toBe(13);
  });

  it("ninguna hora seca con luz: lo dice y marca la menos mala, nunca «mejor»", () => {
    const r = mejorHora(dia((h) => ({ probLluviaPct: h === 15 ? 40 : 80, lluviaMm: 1 })), luz, null, rodaje);
    expect(r).toMatchObject({ estado: "menos-mala", desde: 15, hasta: 16 });
    expect(r.texto).toBe("Carrera · Rodaje: ninguna hora seca con luz; la menos mala, de 15 a 16");
  });

  it("hoy de noche: no quedan horas con luz", () => {
    const r = mejorHora(dia(), luz, "2026-11-03T18:30:00.000Z", rodaje);
    expect(r).toMatchObject({ estado: "sin-hueco", desde: null });
    expect(r.texto).toBe("Carrera · Rodaje: no quedan horas con luz");
  });

  it("una sesión más larga que el día no se inventa un hueco", () => {
    expect(mejorHora(dia(), luz, null, { ...largo, duracionS: 12 * 3600 }).estado).toBe("sin-hueco");
  });

  it("la banda va de inicio a fin en UTC", () => {
    const r = mejorHora(dia(), luz, null, largo);
    expect(r.desdeUtc).toBe("2026-11-03T07:00:00.000Z");
    expect(r.hastaUtc).toBe("2026-11-03T10:00:00.000Z");
  });
  // El caso que lo pidió (Alcobendas, 3-nov): mañana en calma y fría, mediodía templado con más racha.
  const tresNov = (h: number): Partial<FranjaHoraria> => ({
    temperaturaC: [4.6, 5, 7, 9, 11, 12.5, 13.5, 14, 14.5, 14, 13][h - 8] ?? 4,
    rachaKmh: h < 10 ? 10 : 18,
  });

  it("el frío va antes que el viento: no la mañana en calma a 4,6 °C, sino la primera hora templada", () => {
    expect(MEJOR_HORA.umbralFrioC).toBe(8);
    expect(mejorHora(dia(tresNov), luz, null, rodaje)).toMatchObject({ estado: "buena", desde: 11, hasta: 12 });
  });

  it("entre horas templadas, el viento sigue mandando", () => {
    const r = mejorHora(dia((h) => ({ ...tresNov(h), rachaKmh: h === 13 ? 8 : 25 })), luz, null, rodaje);
    expect(r.desde).toBe(13);
  });

  it("todo el día frío: la ventana menos fría, nunca la más temprana a ciegas", () => {
    const r = mejorHora(dia((h) => ({ temperaturaC: h === 14 ? 6.5 : 2 })), luz, null, rodaje);
    expect(r).toMatchObject({ estado: "buena", desde: 14, hasta: 15 });
  });

  it("una diferencia de frío dentro del escalón (7 frente a 7,5 °C) empata y gana la más temprana", () => {
    const r = mejorHora(dia((h) => ({ temperaturaC: h === 8 ? 7 : 7.5 })), luz, null, rodaje);
    expect(r.desde).toBe(8);
  });
});
