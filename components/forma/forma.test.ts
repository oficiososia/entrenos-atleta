import { describe, expect, it } from "vitest";

import { conSigno, estadoDeFrescura, fraseDeFrescura, graficaDeForma, type PuntoDeLaPmc } from "./forma";

function serie(n: number, desde = "2026-11-12"): PuntoDeLaPmc[] {
  const t0 = Date.parse(`${desde}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const ctl = 40 + i * 0.5;
    const atl = 45 + Math.sin(i) * 10;
    return { date: new Date(t0 + i * 86_400_000).toISOString().slice(0, 10), ctl, atl, tsb: ctl - atl };
  });
}

describe("estadoDeFrescura", () => {
  it("corta en +5, −10 y −25", () => {
    expect(estadoDeFrescura(6)).toBe("fresco");
    expect(estadoDeFrescura(5)).toBe("equilibrio");
    expect(estadoDeFrescura(-10)).toBe("equilibrio");
    expect(estadoDeFrescura(-11)).toBe("carga");
    expect(estadoDeFrescura(-25)).toBe("carga");
    expect(estadoDeFrescura(-26)).toBe("mucha-carga");
  });

  it("la frase dice el estado sin rayas", () => {
    expect(fraseDeFrescura(-12)).toBe("Fondo menos fatiga: hoy vas con carga");
    expect(fraseDeFrescura(-12)).not.toMatch(/[\u2013\u2014]/);
    expect(fraseDeFrescura(-12, { pasado: true })).toBe("Fondo menos fatiga: ibas con carga");
  });
});

describe("conSigno", () => {
  it("usa el signo menos de verdad, no el guion", () => {
    expect(conSigno(7)).toBe("+7");
    expect(conSigno(-7)).toBe("\u22127");
    expect(conSigno(0)).toBe("0");
  });
});

describe("graficaDeForma", () => {
  it("sin dos puntos no hay gráfica", () => {
    expect(graficaDeForma([])).toBeNull();
    expect(graficaDeForma(serie(1))).toBeNull();
  });

  it("se queda con las últimas seis semanas y acaba en «Hoy»", () => {
    const g = graficaDeForma(serie(60))!;
    expect(g.ctl.split(" L")).toHaveLength(42);
    expect(g.eje.map((e) => e.texto).at(-1)).toBe("Hoy");
    // Un día pasado (el Calendario): el eje lo nombra, no dice «Hoy».
    const pasada = graficaDeForma(serie(60), { hasta: "2026-12-13" })!;
    expect(pasada.eje.map((e) => e.texto).at(-1)).not.toBe("Hoy");
    expect(g.eje).toHaveLength(4);
    expect(g.finCtl.x).toBe(320);
  });

  it("las líneas caben en el lienzo y el relleno se cierra abajo", () => {
    const g = graficaDeForma(serie(42))!;
    const ys = [...g.ctl.matchAll(/[ML][\d.]+ ([\d.]+)/g), ...g.atl.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(120);
    expect(g.ctlRelleno.endsWith("L320 120 L0 120 Z")).toBe(true);
  });

  it("las cifras de hoy son las del último punto, redondeadas", () => {
    const s = serie(10);
    const u = s.at(-1)!;
    expect(graficaDeForma(s)!.hoy).toEqual({ ctl: Math.round(u.ctl), atl: Math.round(u.atl), tsb: Math.round(u.tsb) });
  });
});
