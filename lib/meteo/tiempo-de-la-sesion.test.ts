import { describe, expect, it } from "vitest";

import type { FranjaHoraria } from "./prevision-del-dia";
import { iconoDe, textoDelViento, vistaDelTiempo } from "./tiempo-de-la-sesion";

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
      sitio: "en Alcobendas",
    });
    if (v.estado !== "ok") throw new Error();
    expect(v.horas).toHaveLength(16);
    expect(v.horas[0]).toMatchObject({ hora: "06", seca: true, llueve: false, icono: "luna-nubes" });
    const doce = v.horas.find((x) => x.hora === "12")!;
    expect(doce).toMatchObject({ lluvia: "70 %", llueve: true, seca: false, icono: "lluvia" });
    expect(v.resumen).toBe("Seco de 6 a 12 y de 13 a 22");
    expect(v.viento).toBeNull();
    expect(v.sitio).toBe("en Alcobendas");
  });

  it("hoy a las 16:20: solo lo que queda", () => {
    const v = vistaDelTiempo(dia(), { ahoraIso: "2026-11-02T15:20:00.000Z", sitio: "donde estás" });
    if (v.estado !== "ok") throw new Error();
    expect(v.horas[0].hora).toBe("16");
    expect(v.resumen).toBe("Seco el resto del día");
  });

  it("sin probabilidad: «—», no «0 %»", () => {
    const v = vistaDelTiempo(dia(() => ({ probLluviaPct: null })), { ahoraIso: null, sitio: "x" });
    if (v.estado !== "ok") throw new Error();
    expect(v.horas[0].lluvia).toBe("—");
  });
});
