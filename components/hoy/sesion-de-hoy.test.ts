import { describe, expect, it } from "vitest";

import {
  cifrasDelEncadenado,
  conMayuscula,
  durezaDeLaSesion,
  horarioDeLaSesion,
  horarioDelEncadenado,
  nombreDelEncadenado,
} from "./sesion-de-hoy";
import { medidaDelPaso, resumenDeLaSerie } from "./sesion-de-hoy";

describe("durezaDeLaSesion", () => {
  it("sale del TSS por hora", () => {
    expect(durezaDeLaSesion({ tss: 40, duracionS: 3600 })).toBe("suave");
    expect(durezaDeLaSesion({ tss: 75, duracionS: 3600 })).toBe("media");
    expect(durezaDeLaSesion({ tss: 76, duracionS: 3600 })).toBe("dura");
  });

  it("sin TSS o con una sesión de menos de diez minutos, nada", () => {
    expect(durezaDeLaSesion({ tss: null, duracionS: 3600 })).toBeNull();
    expect(durezaDeLaSesion({ tss: 0, duracionS: 3600 })).toBeNull();
    expect(durezaDeLaSesion({ tss: 20, duracionS: 300 })).toBeNull();
  });
});

describe("horarioDeLaSesion", () => {
  it("de la hora y la duración, «10:00 a 12:15»", () => {
    expect(horarioDeLaSesion("10:00:00", 8100)).toBe("10:00 a 12:15");
  });

  it("sin duración, solo la hora; sin hora, nada", () => {
    expect(horarioDeLaSesion("7:30", null)).toBe("07:30");
    expect(horarioDeLaSesion(null, 3600)).toBeNull();
    expect(horarioDeLaSesion("25:00", 3600)).toBeNull();
  });
});

describe("encadenado", () => {
  const tramos = [
    { disciplina: "ciclismo" as const, duracionS: 5400, tss: 80, hora: "16:00:00" },
    { disciplina: "carrera" as const, duracionS: 1500, tss: 25, hora: null },
  ];

  it("se llama por sus deportes", () => {
    expect(nombreDelEncadenado(tramos)).toBe("Bici y carrera");
  });

  it("su horario va del inicio de la bici al final de la carrera", () => {
    expect(horarioDelEncadenado(tramos)).toBe("16:00 a 17:55");
  });

  it("las cifras: el total y cada tramo, tres como mucho", () => {
    const c = cifrasDelEncadenado(tramos);
    expect(c.map((x) => x.etiqueta)).toEqual(["total", "bici", "carrera"]);
  });

  it("sin duraciones, la carga en TSS", () => {
    const c = cifrasDelEncadenado(tramos.map((t) => ({ ...t, duracionS: null })));
    expect(c).toEqual([{ valor: "105", unidad: "TSS", etiqueta: "carga" }]);
  });
});

it("conMayuscula", () => {
  expect(conMayuscula("distancia")).toBe("Distancia");
  expect(conMayuscula("")).toBe("");
});

describe("resumenDeLaSerie", () => {
  const Z = (zone: string, duration_s: number) => ({ type: "interval" as const, duration_s, target: { zone } });
  const R = (duration_s: number) => ({ type: "rest" as const, duration_s });

  it("series escritas en plano", () => {
    const steps = [Z("Z1", 600), Z("Z2", 900), Z("Z4", 480), Z("Z1", 240), Z("Z4", 480), Z("Z1", 240), Z("Z4", 480), Z("Z1", 240), Z("Z4", 480), Z("Z2", 900), Z("Z1", 360)];
    expect(resumenDeLaSerie({ version: 1, steps } as never)).toBe("4 × 8 min en Z4 · rec. 4 min");
  });

  it("un bloque repeat del entrenador", () => {
    const steps = [Z("Z1", 600), { type: "repeat" as const, reps: 6, children: [Z("Z5", 180), R(90)] }, Z("Z1", 300)];
    expect(resumenDeLaSerie({ version: 1, steps } as never)).toBe("6 × 3 min en Z5 · rec. 1 min 30 s");
  });

  it("sin serie repetida, null", () => {
    expect(resumenDeLaSerie({ version: 1, steps: [Z("Z1", 600), Z("Z2", 3000), Z("Z1", 600)] } as never)).toBeNull();
    expect(resumenDeLaSerie(null)).toBeNull();
  });

  it("medidas", () => {
    expect(medidaDelPaso({ duration_s: 45 })).toBe("45 s");
    expect(medidaDelPaso({ duration_s: 4500 })).toBe("1 h 15 min");
    expect(medidaDelPaso({ distance_m: 400 })).toBe("400 m");
    expect(medidaDelPaso({ distance_m: 1500 })).toBe("1,5 km");
  });
});
