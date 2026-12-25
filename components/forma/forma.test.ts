import { describe, expect, it } from "vitest";

import { comoVaLaFrescura, conSigno, estadoDeFrescura, fraseDeFrescura, graficaDeForma, puntoMasCercano, type PuntoDeLaPmc } from "./forma";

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

describe("graficaDeForma con rango (Analítica)", () => {
  it("con las opciones de serie no cambia nada de lo que pinta Hoy", () => {
    const g = graficaDeForma(serie(60))!;
    expect(g.inicio).toBe(0);
    expect(g.puntos).toHaveLength(42);
    expect(g.puntos.at(-1)).toMatchObject({ x: 320, ctl: g.hoy.ctl, atl: g.hoy.atl, tsb: g.hoy.tsb });
    expect(g.ctlRelleno.endsWith("L320 120 L0 120 Z")).toBe(true);
  });

  it("un año se dibuja con un tope de puntos y acaba en el de hoy", () => {
    const s = serie(365, "2025-12-24");
    const g = graficaDeForma(s, { dias: 365, maxPuntos: 96, eje: "trimestres" })!;
    expect(g.puntos.length).toBeLessThanOrEqual(96);
    expect(g.puntos.at(-1)!.date).toBe(s.at(-1)!.date);
    expect(g.puntos[0].x).toBe(0);
    expect(g.finCtl.x).toBe(320);
    expect(g.eje.map((e) => e.texto)).toEqual(["ene", "abr", "jul", "oct", "Hoy"]);
    // Cada mes, en su sitio: enero empieza a los 8 días de un año que arranca el 24 de diciembre.
    expect(g.eje[0].x).toBeCloseTo((8 / 364) * 320, 5);
  });

  it("tres meses rotulan el día 1 de cada mes", () => {
    const g = graficaDeForma(serie(90, "2026-09-25"), { dias: 90, eje: "meses" })!;
    expect(g.eje.map((e) => e.texto)).toEqual(["oct", "nov", "dic", "Hoy"]);
  });

  it("quien acaba de empezar: la línea ocupa solo sus días, a la derecha", () => {
    const vacios: PuntoDeLaPmc[] = serie(30, "2026-11-12").map((p) => ({ ...p, ctl: 0, atl: 0, tsb: 0 }));
    const con = serie(12, "2026-12-12");
    const g = graficaDeForma([...vacios, ...con], { dias: 42, arranque: true })!;
    expect(g.puntos).toHaveLength(12);
    expect(g.inicio).toBeCloseTo((30 / 41) * 320, 5);
    expect(g.puntos[0].x).toBeCloseTo(g.inicio, 5);
    expect(g.ctlRelleno.endsWith(`L320 120 L${g.inicio.toFixed(1)} 120 Z`)).toBe(true);
    // Sin `arranque`, los ceros se dibujan (lo de siempre).
    expect(graficaDeForma([...vacios, ...con], { dias: 42 })!.puntos).toHaveLength(42);
    // Con un solo día de datos no hay línea.
    expect(graficaDeForma([...vacios, ...con.slice(0, 1)], { dias: 31, arranque: true })).toBeNull();
  });

  it("el punto más cercano a donde está el dedo", () => {
    const g = graficaDeForma(serie(42))!;
    expect(puntoMasCercano(g.puntos, -20)).toBe(0);
    expect(puntoMasCercano(g.puntos, 999)).toBe(41);
    expect(puntoMasCercano(g.puntos, g.puntos[17].x + 1)).toBe(17);
  });

  it("la frescura de un día, en dos palabras y sin género", () => {
    expect(comoVaLaFrescura(8)).toBe("con frescura");
    expect(comoVaLaFrescura(0)).toBe("en equilibrio");
    expect(comoVaLaFrescura(-18)).toBe("con carga");
    expect(comoVaLaFrescura(-30)).toBe("con mucha carga");
  });
});
