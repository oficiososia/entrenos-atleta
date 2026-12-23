import { describe, expect, it } from "vitest";

import type { FranjaHoraria } from "@/lib/meteo/prevision-del-dia";

import { horaDecimal, inicioDeLaTira, ropaPara, textoDeHora, tiempoDeHoy } from "./tiempo-de-hoy";

/** Un día de diciembre en Madrid (UTC+1): la franja local `h` empieza a las h−1 UTC. */
function dia(opciones: { lluviaA?: number } = {}): FranjaHoraria[] {
  return Array.from({ length: 24 }, (_, h) => ({
    inicioUtc: `2026-12-23T${String((h + 23) % 24).padStart(2, "0")}:00:00.000Z`,
    horaLocal: h,
    temperaturaC: 4 + Math.max(0, 8 - Math.abs(h - 14)),
    vientoKmh: 10,
    vientoDirGrados: 270,
    rachaKmh: null,
    probLluviaPct: h === opciones.lluviaA ? 70 : 0,
    lluviaMm: null,
    codigoTiempo: 1,
    deDia: h >= 8 && h < 18,
  }));
}

const luz = { amanecerUtc: "2026-12-23T07:35:00.000Z", atardecerUtc: "2026-12-23T16:55:00.000Z" };

describe("horas", () => {
  it("horaDecimal y textoDeHora", () => {
    expect(horaDecimal("10:15:00")).toBe(10.25);
    expect(horaDecimal("x")).toBeNull();
    expect(textoDeHora(17.9)).toBe("17:54");
  });

  it("la tira empieza ahora, o antes si la sesión no cabe, y nunca pasa del día", () => {
    expect(inicioDeLaTira(9.5, null)).toBe(9);
    expect(inicioDeLaTira(8, { inicio: 15, fin: 17 })).toBe(13);
    expect(inicioDeLaTira(22, null)).toBe(16);
  });
});

it("la ropa depende del deporte", () => {
  expect(ropaPara(8, "ciclismo")).toMatch(/manguitos/);
  expect(ropaPara(8, "carrera")).toMatch(/manga larga/);
  expect(ropaPara(28, null)).toMatch(/agua/);
});

describe("tiempoDeHoy", () => {
  const ahora = new Date("2026-12-23T08:10:00.000Z"); // 9:10 en Madrid

  it("ocho horas desde ahora, con la sesión marcada encima", () => {
    const v = tiempoDeHoy({
      franjas: dia(),
      luz,
      ahora,
      lugar: "Valladolid",
      sesiones: [{ hora: "10:00:00", duracionS: 7200, disciplina: "ciclismo", encadenado: false }],
    })!;
    expect(v.horas).toHaveLength(8);
    expect(v.horas[0].hora).toBe("9");
    expect(v.banda).toMatchObject({ disciplina: "ciclismo", texto: "Tu bici, 10:00" });
    expect(v.banda!.desde).toBeCloseTo(1 / 8);
    expect(v.banda!.ancho).toBeCloseTo(2 / 8);
    expect(v.banda!.cubre).toEqual([1, 1]);
    expect(v.consejo.map((t) => t.texto).join("")).toMatch(/^Sales con \d+°: /);
  });

  it("la banda pinta horas enteras; la hora a medias, con su parte", () => {
    const v = tiempoDeHoy({
      franjas: dia(),
      luz,
      ahora,
      lugar: "x",
      sesiones: [{ hora: "10:00:00", duracionS: 5400, disciplina: "ciclismo", encadenado: false }],
    })!;
    expect(v.banda!.desde).toBeCloseTo(1 / 8);
    expect(v.banda!.ancho).toBeCloseTo(2 / 8);
    expect(v.banda!.cubre).toEqual([1, 0.5]);
  });

  it("la puesta de sol solo si cae dentro de la tira", () => {
    const tarde = tiempoDeHoy({ franjas: dia(), luz, ahora: new Date("2026-12-23T12:00:00.000Z"), lugar: "x", sesiones: [] })!;
    expect(tarde.puesta?.hora).toBe("17:55");
    const temprano = tiempoDeHoy({ franjas: dia(), luz, ahora, lugar: "x", sesiones: [] })!;
    expect(temprano.puesta).toBeNull();
  });

  it("sin sesión, avisa de cuándo llueve", () => {
    const v = tiempoDeHoy({ franjas: dia({ lluviaA: 15 }), luz, ahora, lugar: "x", sesiones: [] })!;
    expect(v.lluvia).toBe("70 % a las 15:00");
    expect(v.consejo.map((t) => t.texto).join("")).toMatch(/no llueve hasta las 15:00/);
    expect(v.banda).toBeNull();
  });

  it("un cielo de llovizna cuenta como lluvia aunque la probabilidad sea baja", () => {
    const franjas = dia().map((f) => (f.horaLocal === 9 ? { ...f, codigoTiempo: 51, probLluviaPct: 10 } : f));
    const v = tiempoDeHoy({ franjas, luz, ahora, lugar: "x", sesiones: [] })!;
    expect(v.lluvia).toBe("Lloviendo ahora");
    expect(v.consejo.map((t) => t.texto).join("")).toMatch(/^Llueve ahora/);
  });

  it("sin franjas no hay vista; nada visible lleva rayas", () => {
    expect(tiempoDeHoy({ franjas: [], luz, ahora, lugar: "x", sesiones: [] })).toBeNull();
    const v = tiempoDeHoy({ franjas: dia(), luz, ahora, lugar: "x", sesiones: [] })!;
    expect(JSON.stringify(v)).not.toMatch(/[\u2013\u2014]/);
  });
});
