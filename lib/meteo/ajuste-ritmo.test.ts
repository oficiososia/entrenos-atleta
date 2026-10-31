import { describe, expect, it } from "vitest";

import {
  PARAMETROS_AJUSTE_CALOR_POR_DEFECTO,
  ajustarRitmoCarrera,
  ajustarRitmoNatacion,
  escalonCiclismoMasCercano,
} from "./ajuste-ritmo";
import { calcularWbgt } from "./wbgt";
import type { CondicionMeteo } from "./tipos";

describe("ajustarRitmoCarrera", () => {
  it("dentro del rango óptimo (7,5-15°C WBGT) no penaliza", () => {
    const r = ajustarRitmoCarrera(300, 10);
    expect(r.gradosFueraDeRango).toBe(0);
    expect(r.penalizacionPct).toBe(0);
    expect(r.ritmoAjustadoSKm).toBe(300);
  });

  it("por encima del máximo penaliza proporcionalmente a los grados de exceso", () => {
    // 20°C está 5° por encima de 15°C → 5 * 0,35%/°C = 1,75%
    const r = ajustarRitmoCarrera(300, 20);
    expect(r.gradosFueraDeRango).toBe(5);
    expect(r.penalizacionPct).toBeCloseTo(1.75, 5);
    expect(r.ritmoAjustadoSKm).toBeCloseTo(300 * 1.0175, 5);
  });

  it("por debajo del mínimo también penaliza (frío no es gratis)", () => {
    const r = ajustarRitmoCarrera(300, 2.5); // 5° por debajo de 7,5°C
    expect(r.gradosFueraDeRango).toBe(5);
    expect(r.penalizacionPct).toBeCloseTo(1.75, 5);
  });

  it("respeta parámetros de doctrina no-por-defecto", () => {
    const parametros = { kPorGrado: 0.01, wbgtOptimoMin: 5, wbgtOptimoMax: 12 };
    const r = ajustarRitmoCarrera(300, 22, parametros); // 10° por encima de 12
    expect(r.gradosFueraDeRango).toBe(10);
    expect(r.penalizacionPct).toBeCloseTo(10, 5); // 10 * 1%/°C
  });

  it("32°C WBGT en Madrid (HR 29%) frente a Valencia (HR 70%) dan penalizaciones bien distintas", () => {
    const base: Omit<CondicionMeteo, "temperaturaC" | "humedadPct" | "presionHpa" | "vientoKmh"> = {
      puntoRocioC: 0,
      vientoDirGrados: 0,
      rachaKmh: null,
      radiacionGlobalWm2: 850,
      radiacionDirectaWm2: null,
      radiacionDifusaWm2: null,
      nubosidadPct: null,
      precipitacionMm: null,
      probPrecipitacionPct: null,
      codigoTiempo: null,
      capturadoEn: "2026-08-15T00:00:00.000Z",
      modelo: "test",
    };

    const madrid: CondicionMeteo = { ...base, temperaturaC: 32, humedadPct: 29, presionHpa: 940, vientoKmh: 10 };
    const valencia: CondicionMeteo = { ...base, temperaturaC: 32, humedadPct: 70, presionHpa: 1013, vientoKmh: 10 };

    const wbgtMadrid = calcularWbgt(madrid, 40.4168, -3.7038, "2026-08-15T12:00:00Z");
    const wbgtValencia = calcularWbgt(valencia, 39.4699, -0.3763, "2026-08-15T12:00:00Z");

    // Mismo aire (32°C), pero Valencia (más húmeda) tiene que salir con más
    // WBGT y por tanto con más penalización de ritmo que Madrid.
    expect(wbgtValencia.wbgtC).toBeGreaterThan(wbgtMadrid.wbgtC);

    const ritmoMadrid = ajustarRitmoCarrera(300, wbgtMadrid.wbgtC);
    const ritmoValencia = ajustarRitmoCarrera(300, wbgtValencia.wbgtC);

    expect(ritmoValencia.penalizacionPct).toBeGreaterThan(ritmoMadrid.penalizacionPct);
    // Y claramente distintos, no una diferencia de redondeo.
    expect(ritmoValencia.penalizacionPct - ritmoMadrid.penalizacionPct).toBeGreaterThan(0.3);
  });

  it("los parámetros por defecto son los publicados por Mantzios 2022", () => {
    expect(PARAMETROS_AJUSTE_CALOR_POR_DEFECTO.wbgtOptimoMin).toBe(7.5);
    expect(PARAMETROS_AJUSTE_CALOR_POR_DEFECTO.wbgtOptimoMax).toBe(15);
    expect(PARAMETROS_AJUSTE_CALOR_POR_DEFECTO.kPorGrado).toBeCloseTo(0.0035, 5);
  });
});

describe("escalonCiclismoMasCercano", () => {
  it("17, 22 y 27°C están en la meseta sin caída significativa", () => {
    expect(escalonCiclismoMasCercano(17).caidaSignificativa).toBe(false);
    expect(escalonCiclismoMasCercano(22).caidaSignificativa).toBe(false);
    expect(escalonCiclismoMasCercano(27).caidaSignificativa).toBe(false);
  });

  it("32°C es el desplome medido, con menos potencia que la meseta", () => {
    const punto = escalonCiclismoMasCercano(32);
    expect(punto.caidaSignificativa).toBe(true);
    expect(punto.potenciaMediaW).toBeLessThan(322);
  });

  it("devuelve el punto medido más cercano, no interpola", () => {
    expect(escalonCiclismoMasCercano(19).wbgtAproximadoC).toBe(17); // más cerca de 17 que de 22
    expect(escalonCiclismoMasCercano(23).wbgtAproximadoC).toBe(22);
  });
});

describe("ajustarRitmoNatacion", () => {
  it("nunca toca el ritmo — identidad explicada, no un hueco silencioso", () => {
    const r = ajustarRitmoNatacion(90);
    expect(r.ritmoAjustadoSPor100m).toBe(90);
    expect(r.motivo).toMatch(/temperatura del agua/i);
  });
});
