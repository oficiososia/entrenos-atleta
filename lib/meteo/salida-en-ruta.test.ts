import { describe, expect, it } from "vitest";

import type { PuntoDeRuta } from "@/lib/rutas/gpx";

import type { FranjaHoraria } from "./prevision-del-dia";
import { indexar, rejillaDeLaRuta, type PrevisionDeLaRuta } from "./rejilla-de-la-ruta";
import {
  analizarSalida,
  barridoDeSalidas,
  compararSentidos,
  duracionTexto,
  enSentido,
  mejorDe,
  salidaPorDefecto,
} from "./salida-en-ruta";
import { instanteDeMadrid } from "./tiempo-en-ruta";

const GRADO = 111_195;
/** 30 km en línea recta hacia el norte, llana. */
const RUTA: PuntoDeRuta[] = Array.from({ length: 301 }, (_, i) => ({ lat: 40 + (i * 100) / GRADO, lon: -3.7, ele: 650 }));
const FECHA = "2026-11-20";

/**
 * La previsión de prueba, igual en toda la ruta: viento del norte (de cara a
 * la ida) de `vientoKmh`; lluvia de 9 a 11 (Madrid); de día de 8 a 18; 4 °C a
 * las 7 subiendo un grado por hora.
 */
function prevision(vientoKmh = 25, lluvia: (h: number) => boolean = (h) => h >= 9 && h < 11): PrevisionDeLaRuta {
  const rejilla = rejillaDeLaRuta(RUTA);
  const inicio = instanteDeMadrid(FECHA, "00:00")!;
  const franjas: FranjaHoraria[] = Array.from({ length: 36 }, (_, i) => {
    const h = i % 24;
    return {
      inicioUtc: new Date(inicio + i * 3_600_000).toISOString(),
      horaLocal: h,
      temperaturaC: 4 + (h - 7),
      vientoKmh,
      vientoDirGrados: 0,
      rachaKmh: null,
      probLluviaPct: lluvia(h) && i < 24 ? 90 : 0,
      lluviaMm: lluvia(h) && i < 24 ? 2 : 0,
      codigoTiempo: lluvia(h) ? 61 : 1,
      deDia: h >= 8 && h < 18,
    };
  });
  return { rejilla, franjas: rejilla.map(() => franjas) };
}

describe("analizarSalida", () => {
  it("con viento de cara, más lento, con sus minutos de cara, de lluvia y su llegada", () => {
    const p = indexar(prevision());
    const salida = instanteDeMadrid(FECHA, "09:00")!;
    const s = analizarSalida(RUTA, "bici", 30, salida, p)!;
    expect(s.duracionS).toBeGreaterThan(3600 * 1.15);
    expect(s.deCaraMin).toBeCloseTo(s.duracionS / 60, 0);
    expect(s.lluviaMin).toBeGreaterThan(60);
    expect(s.nocheMin).toBe(0);
    expect(s.sinPrevisionMin).toBe(0);
    expect(s.tempMinC).toBe(6);
    expect(s.llegada).toMatch(/^10:\d\d$/);
    expect(s.filas.length).toBe(s.paso.tramos.length);
  });

  it("sin previsión a esa hora, lo dice en minutos", () => {
    const p = indexar({ ...prevision(), franjas: rejillaDeLaRuta(RUTA).map(() => []) });
    const s = analizarSalida(RUTA, "bici", 30, instanteDeMadrid(FECHA, "09:00")!, p)!;
    expect(s.sinPrevisionMin).toBeCloseTo(60, -1);
    expect(s.deCaraMin).toBe(0);
  });
});

describe("compararSentidos", () => {
  it("con viento del norte, la vuelta (hacia el sur) va a favor y gana", () => {
    const p = indexar(prevision(25, () => false));
    const r = compararSentidos(RUTA, "bici", 30, instanteDeMadrid(FECHA, "11:00")!, p);
    expect(r.ida!.deCaraMin).toBeGreaterThan(0);
    expect(r.vuelta!.deCaraMin).toBe(0);
    expect(r.vuelta!.duracionS).toBeLessThan(r.ida!.duracionS);
    expect(r.mejor).toBe("vuelta");
  });

  it("sin viento ni lluvia, empatan", () => {
    const p = indexar(prevision(0, () => false));
    expect(compararSentidos(RUTA, "bici", 30, instanteDeMadrid(FECHA, "11:00")!, p).mejor).toBeNull();
  });

  it("la vuelta son los mismos puntos al revés", () => {
    expect(enSentido(RUTA, "vuelta")[0]).toEqual(RUTA.at(-1));
    expect(enSentido(RUTA, "ida")[0]).toEqual(RUTA[0]);
  });
});

describe("barridoDeSalidas", () => {
  it("de 6 a 21; la noche y la lluvia, marcadas; la mejor es seca, con luz y con menos frío", () => {
    const p = indexar(prevision(25));
    const b = barridoDeSalidas(RUTA, "bici", 30, FECHA, p, 0);
    expect(b.horas.map((h) => h.hora)).toEqual(Array.from({ length: 16 }, (_, i) => 6 + i));
    expect(b.horas.find((h) => h.hora === 6)!.estado).toBe("noche");
    expect(b.horas.find((h) => h.hora === 9)!.estado).toBe("lluvia");
    expect(b.horas.find((h) => h.hora === 12)!.estado).toBe("seca");
    // Seca y con luz: de 11 a 16 (la de 17 acaba de noche). Con viento igual,
    // gana la menos fría: a partir de las 11 ya hay más de 8 °C en toda la ruta.
    expect(b.mejor).toBe(11);
  });

  it("las horas que ya pasaron no cuentan", () => {
    const p = indexar(prevision(25));
    const b = barridoDeSalidas(RUTA, "bici", 30, FECHA, p, instanteDeMadrid(FECHA, "12:30")!);
    expect(b.horas.find((h) => h.hora === 11)!.estado).toBe("pasada");
    expect(b.mejor).toBe(13);
  });
});

describe("lo demás", () => {
  it("mejorDe salta las que faltan", () => {
    const p = indexar(prevision(25));
    const a = analizarSalida(RUTA, "bici", 30, instanteDeMadrid(FECHA, "09:00")!, p);
    const b = analizarSalida(RUTA, "bici", 30, instanteDeMadrid(FECHA, "12:00")!, p);
    expect(mejorDe([null, a, b], "bici")).toBe(2);
    expect(mejorDe([null], "bici")).toBeNull();
  });

  it("salidaPorDefecto: otro día a las 9; hoy, la próxima hora en punto, entre las 9 y las 21", () => {
    expect(salidaPorDefecto("2026-11-21", "2026-11-20", 0)).toBe("09:00");
    expect(salidaPorDefecto(FECHA, FECHA, instanteDeMadrid(FECHA, "07:10")!)).toBe("09:00");
    expect(salidaPorDefecto(FECHA, FECHA, instanteDeMadrid(FECHA, "12:40")!)).toBe("13:00");
    expect(salidaPorDefecto(FECHA, FECHA, instanteDeMadrid(FECHA, "22:15")!)).toBe("21:00");
  });

  it("duracionTexto", () => {
    expect(duracionTexto(45 * 60)).toBe("45 min");
    expect(duracionTexto(2 * 3600)).toBe("2 h");
    expect(duracionTexto(2 * 3600 + 35 * 60)).toBe("2 h 35 min");
  });
});
