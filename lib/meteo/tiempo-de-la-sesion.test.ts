import { describe, expect, it } from "vitest";

import type { FranjaHoraria } from "./prevision-del-dia";
import { iconoDe, textoDelSitio, textoDelViento, vistaDelTiempo } from "./tiempo-de-la-sesion";

function franja(h: number, extra: Partial<FranjaHoraria> = {}): FranjaHoraria {
  return {
    inicioUtc: new Date(Date.UTC(2026, 10, 1, 23 + h)).toISOString(),
    horaLocal: h,
    temperaturaC: 10 + h / 2,
    vientoKmh: 8,
    vientoDirGrados: 270,
    rachaKmh: 15,
    probLluviaPct: 0,
    lluviaMm: 0,
    codigoTiempo: 1,
    deDia: h >= 8 && h < 18,
    ...extra,
  };
}

const dia = (f: (h: number) => Partial<FranjaHoraria> = () => ({})) =>
  Array.from({ length: 24 }, (_, h) => franja(h, f(h)));

describe("iconoDe", () => {
  it("WMO → icono, con luna de noche", () => {
    expect(iconoDe(0, true)).toBe("sol");
    expect(iconoDe(0, false)).toBe("luna");
    expect(iconoDe(2, false)).toBe("luna-nubes");
    expect(iconoDe(61, true)).toBe("lluvia");
    expect(iconoDe(81, true)).toBe("lluvia");
    expect(iconoDe(53, true)).toBe("llovizna");
    expect(iconoDe(95, true)).toBe("tormenta");
    expect(iconoDe(null, true)).toBeNull();
  });
});

describe("textoDelViento", () => {
  it("flojo, no se dice", () => {
    expect(textoDelViento(dia())).toBeNull();
  });
  it("≥ 15 km/h: el más fuerte, con su rumbo", () => {
    expect(textoDelViento(dia((h) => (h === 14 ? { vientoKmh: 22.4, vientoDirGrados: 315 } : {})))).toBe(
      "Viento del noroeste, 22 km/h",
    );
  });
  it("rachas ≥ 30 aunque la media sea floja", () => {
    expect(textoDelViento(dia((h) => (h === 9 ? { rachaKmh: 34 } : {})))).toBe("Viento del oeste, 8 km/h, rachas de 34");
  });
});

describe("vistaDelTiempo", () => {
  it("un día que viene: 16 horas de 06 a 21, la seca marcada y la lluviosa no", () => {
    const v = vistaDelTiempo(dia((h) => (h === 12 ? { probLluviaPct: 70, codigoTiempo: 61 } : {})), {
      ahoraIso: null,
      sitio: "En Alcobendas",
    });
    if (v.estado !== "ok") throw new Error();
    expect(v.horas).toHaveLength(16);
    expect(v.horas[0]).toMatchObject({ hora: "06", seca: true, llueve: false, icono: "luna-nubes", lluvia: null });
    const doce = v.horas.find((x) => x.hora === "12")!;
    expect(doce).toMatchObject({ lluvia: "70 %", llueve: true, seca: false, icono: "lluvia" });
    expect(v.resumen).toBe("Seco de 6 a 12 y de 13 a 22");
    expect(v.viento).toBeNull();
    expect(v.sitio).toBe("En Alcobendas");
  });

  it("hoy a las 16:20: solo lo que queda", () => {
    const v = vistaDelTiempo(dia(), { ahoraIso: "2026-11-02T15:20:00.000Z", sitio: "Donde estás" });
    if (v.estado !== "ok") throw new Error();
    expect(v.horas[0].hora).toBe("16");
    expect(v.resumen).toBe("Seco el resto del día");
  });

  it("el % solo cuando llueve; sin probabilidad pero con lluvia, los mm", () => {
    const v = vistaDelTiempo(dia((h) => ({ probLluviaPct: null, lluviaMm: h === 9 ? 1.2 : 0 })), { ahoraIso: null, sitio: "x" });
    if (v.estado !== "ok") throw new Error();
    expect(v.horas.find((x) => x.hora === "08")!.lluvia).toBeNull();
    expect(v.horas.find((x) => x.hora === "09")!.lluvia).toBe("1,2 mm");
  });

  it("la curva: máxima y mínima de las horas de la tira", () => {
    const v = vistaDelTiempo(dia(), { ahoraIso: null, sitio: "x" });
    if (v.estado !== "ok") throw new Error();
    // `franja` pone 10 + h/2: de 13° a las 6 a 20,5° a las 21.
    expect(v.curva).toEqual({ max: { i: 15, texto: "21°" }, min: { i: 0, texto: "13°" } });
  });

  it("amanecer y atardecer sobre la tira (que empieza a las 6)", () => {
    const luz = { amanecerUtc: "2026-11-02T06:45:00.000Z", atardecerUtc: "2026-11-02T17:10:00.000Z" };
    const v = vistaDelTiempo(dia(), { ahoraIso: null, sitio: "x", luz });
    if (v.estado !== "ok") throw new Error();
    expect(v.marcasDeLuz.map((m) => m.tipo)).toEqual(["amanecer", "atardecer"]);
    expect(v.marcasDeLuz[0].posicion).toBeCloseTo(1.75 / 16);
    expect(v.marcasDeLuz[0].hora).toBe("7:45");
    expect(v.marcasDeLuz[1].hora).toBe("18:10");
  });

  it("el sitio, con una sola forma", () => {
    expect(textoDelSitio("Alcobendas")).toBe("En Alcobendas");
    expect(textoDelSitio(null)).toBe("Donde estás");
  });
});
