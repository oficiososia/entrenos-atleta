import { describe, expect, it } from "vitest";

import type { ResultadoWbgt } from "@/lib/meteo/wbgt";

import { esSesionContinua, evaluarAjusteCalor, ritmoObjetivoDeSesion } from "./ajuste-calor";

/**
 * Casos obligatorios del encargo: día fresco (nada), día de calor (ajusta),
 * bici (no se toca), y el caso real verificado (4:30/km, WBGT 29,8 → 4:44).
 * "Objetivo por potencia/pulso" no tiene representación propia en este
 * modelo — para "carrera" SIEMPRE hay ritmo, nunca pulso ni potencia (ver el
 * comentario grande en `ajuste-calor.ts`) — así que ese caso lo cubre el
 * mismo test que "disciplina distinta de carrera".
 */

function wbgt(over: Partial<ResultadoWbgt> = {}): ResultadoWbgt {
  return {
    wbgtC: 10,
    metodo: "liljegren",
    confianza: "alta",
    motivoConfianza: null,
    ...over,
  };
}

describe("evaluarAjusteCalor", () => {
  it("día fresco (WBGT dentro de 7,5-15 °C): no enseña nada", () => {
    const resultado = evaluarAjusteCalor({
      discipline: "carrera",
      esContinua: true,
      ritmoObjetivoSKm: 270, // 4:30/km
      wbgt: wbgt({ wbgtC: 12 }),
    });
    expect(resultado).toBeNull();
  });

  it("caso real verificado: 4:30/km con WBGT 29,8 → 4:44/km", () => {
    const resultado = evaluarAjusteCalor({
      discipline: "carrera",
      esContinua: true,
      ritmoObjetivoSKm: 270, // 4:30/km
      wbgt: wbgt({ wbgtC: 29.8 }),
    });
    expect(resultado).not.toBeNull();
    expect(resultado?.ritmos?.objetivoLabel).toBe("4:30 /km");
    expect(resultado?.ritmos?.ajustadoLabel).toBe("4:44 /km");
  });

  it("ciclismo: nunca se toca el objetivo (la curva es un escalón, no una rampa)", () => {
    const resultado = evaluarAjusteCalor({
      discipline: "ciclismo",
      esContinua: true,
      ritmoObjetivoSKm: 270,
      wbgt: wbgt({ wbgtC: 32 }),
    });
    expect(resultado).toBeNull();
  });

  it("natación: nunca se toca el objetivo (sin evidencia publicada)", () => {
    const resultado = evaluarAjusteCalor({
      discipline: "natacion",
      esContinua: true,
      ritmoObjetivoSKm: 270,
      wbgt: wbgt({ wbgtC: 32 }),
    });
    expect(resultado).toBeNull();
  });

  it("sin disciplina (p. ej. fuerza): no enseña nada", () => {
    const resultado = evaluarAjusteCalor({
      discipline: null,
      esContinua: true,
      ritmoObjetivoSKm: 270,
      wbgt: wbgt({ wbgtC: 32 }),
    });
    expect(resultado).toBeNull();
  });

  /**
   * CAMBIO DELIBERADO respecto a la primera versión, que aquí devolvía `null`.
   * Sin metros planificados sigue habiendo aviso: ver el bloque «sesiones por
   * tiempo» al final del fichero para el porqué (es el caso NORMAL, no el raro).
   */
  it("sin ritmo objetivo: avisa igual, pero sin inventarse cifras", () => {
    const resultado = evaluarAjusteCalor({
      discipline: "carrera",
      esContinua: true,
      ritmoObjetivoSKm: null,
      wbgt: wbgt({ wbgtC: 32 }),
    });
    expect(resultado).not.toBeNull();
    expect(resultado?.ritmos).toBeNull();
  });

  it("confianza baja: se traslada a la vista para que se pueda avisar", () => {
    const resultado = evaluarAjusteCalor({
      discipline: "carrera",
      esContinua: true,
      ritmoObjetivoSKm: 270,
      wbgt: wbgt({
        wbgtC: 32,
        confianza: "baja",
        motivoConfianza: "Humedad relativa por debajo del 30%.",
      }),
    });
    expect(resultado?.confianzaBaja).toBe(true);
    expect(resultado?.motivoConfianza).toBe("Humedad relativa por debajo del 30%.");
  });

  it("frío también penaliza (por debajo de 7,5 °C)", () => {
    const resultado = evaluarAjusteCalor({
      discipline: "carrera",
      esContinua: true,
      ritmoObjetivoSKm: 270,
      wbgt: wbgt({ wbgtC: 0 }),
    });
    expect(resultado).not.toBeNull();
    // 7,5 °C por debajo del óptimo × 0,35%/°C ≈ 2,6%: más lento, no más rápido.
    expect(resultado?.penalizacionLabel).toBe("2,6 %");
  });
});

describe("ritmoObjetivoDeSesion", () => {
  it("rodaje continuo: duración/distancia → ritmo medio", () => {
    // 10 km en 45 min → 270 s/km → 4:30/km.
    expect(
      ritmoObjetivoDeSesion({ distance_m: 10_000, duration_s: 2_700 }),
    ).toBe(270);
  });

  it("sin distancia planificada: null (no hay ritmo que ajustar)", () => {
    expect(ritmoObjetivoDeSesion({ distance_m: 0, duration_s: 2_700 })).toBeNull();
  });

  it("sin planned: null", () => {
    expect(ritmoObjetivoDeSesion(null)).toBeNull();
  });
});

/**
 * El fallo que esto evita: en unos 8x400 el ritmo MEDIO con descansos puede dar
 * 4:30/km cuando el objetivo real de cada serie es 3:30. Enseñar «haz 4:44 en
 * vez de 4:30» sería darle al atleta un número que nunca pretendió hacer.
 */
describe("sesiones con tramos: el porcentaje sí, las cifras no", () => {
  const wbgtCaluroso = {
    wbgtC: 29.8,
    metodo: "liljegren" as const,
    confianza: "alta" as const,
    motivoConfianza: null,
  };

  it("con tramos NO da ritmos, pero sí el porcentaje", () => {
    const v = evaluarAjusteCalor({
      discipline: "carrera",
      ritmoObjetivoSKm: 270,
      wbgt: wbgtCaluroso,
      esContinua: false,
    });
    expect(v).not.toBeNull();
    expect(v?.ritmos).toBeNull();
    expect(v?.penalizacionLabel).toBe("5,2 %");
  });

  it("continua sí da los dos ritmos", () => {
    const v = evaluarAjusteCalor({
      discipline: "carrera",
      ritmoObjetivoSKm: 270,
      wbgt: wbgtCaluroso,
      esContinua: true,
    });
    expect(v?.ritmos?.objetivoLabel).toContain("4:30");
    expect(v?.ritmos?.ajustadoLabel).toContain("4:44");
  });
});

describe("esSesionContinua", () => {
  it("un solo tramo es continua", () => {
    expect(esSesionContinua({ steps: [{}] })).toBe(true);
  });

  it("dos ya no: un calentamiento suave delante ya tira la media", () => {
    expect(esSesionContinua({ steps: [{}, {}] })).toBe(false);
  });

  it("sin estructura, conservador: no se dan cifras", () => {
    expect(esSesionContinua(null)).toBe(false);
    expect(esSesionContinua(undefined)).toBe(false);
    expect(esSesionContinua({ steps: [] })).toBe(false);
  });
});

/**
 * El agujero que esto tapa: el entrenador prescribe casi siempre por TIEMPO
 * («52 min Z2»), sin metros. Antes, sin ritmo objetivo el aviso de calor no
 * aparecía — o sea, no aparecía casi nunca. Medido en la sesión real del
 * 15 ago: carrera, 3 tramos, `distance_m: 0`.
 */
describe("sesiones por tiempo, sin metros: se avisa igual", () => {
  const calor = {
    wbgtC: 29.8,
    metodo: "liljegren" as const,
    confianza: "alta" as const,
    motivoConfianza: null,
  };

  it("sin ritmo objetivo sigue habiendo aviso, con el porcentaje", () => {
    const v = evaluarAjusteCalor({
      discipline: "carrera",
      ritmoObjetivoSKm: null,
      wbgt: calor,
      esContinua: false,
    });
    expect(v).not.toBeNull();
    expect(v?.ritmos).toBeNull();
    expect(v?.penalizacionLabel).toBe("5,2 %");
  });

  it("sin ritmo NO se inventan cifras aunque la sesión sea continua", () => {
    const v = evaluarAjusteCalor({
      discipline: "carrera",
      ritmoObjetivoSKm: null,
      wbgt: calor,
      esContinua: true,
    });
    expect(v?.ritmos).toBeNull();
  });

  it("y en un día fresco sigue sin decirse nada", () => {
    expect(
      evaluarAjusteCalor({
        discipline: "carrera",
        ritmoObjetivoSKm: null,
        wbgt: { ...calor, wbgtC: 12 },
        esContinua: false,
      }),
    ).toBeNull();
  });
});
