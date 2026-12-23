import { describe, expect, it } from "vitest";

import { sumarDias } from "@/lib/athlete/vista-del-calendario";

import { cifraDeLaForma, fraseDeLaForma, momentoDeLaForma, ventanaDeLaForma, type PuntoDeLaForma } from "./forma";

describe("la forma del día", () => {
  it("el momento sale de la frescura", () => {
    expect(momentoDeLaForma(-30)).toBe("mucha-carga");
    expect(momentoDeLaForma(-14)).toBe("cargando");
    expect(momentoDeLaForma(0)).toBe("equilibrio");
    expect(momentoDeLaForma(8)).toBe("fresco");
  });

  it("lo que viene es previsión y lo dice", () => {
    expect(fraseDeLaForma(-14, false).titular).toBe("Estás cargando.");
    expect(fraseDeLaForma(-14, true).titular).toBe("Previsión con tu plan.");
  });

  it("el signo menos es un menos de verdad", () => {
    expect(cifraDeLaForma(-13.6)).toBe("−14");
    expect(cifraDeLaForma(60.2)).toBe("60");
  });
});

describe("la ventana de la gráfica", () => {
  const serie: PuntoDeLaForma[] = Array.from({ length: 80 }, (_, i) => ({
    f: sumarDias("2026-11-01", i),
    ctl: 50 + i / 10,
    atl: 60,
    tsb: -10,
  }));

  it("cinco semanas atrás y dos de previsión, con el corte en hoy", () => {
    const v = ventanaDeLaForma(serie, "2026-12-19", "2026-12-23");
    expect(v.puntos[0].f).toBe("2026-11-14");
    expect(v.puntos[v.puntos.length - 1].f).toBe("2027-01-02");
    expect(v.puntos[v.corte].f).toBe("2026-12-23");
    expect(v.puntos[v.elegido].f).toBe("2026-12-19");
  });

  it("todo en el futuro: no hay tramo real", () => {
    const v = ventanaDeLaForma(serie, "2027-01-10", "2026-10-01");
    expect(v.corte).toBe(-1);
  });
});
