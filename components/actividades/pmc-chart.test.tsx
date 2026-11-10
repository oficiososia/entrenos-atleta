import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { etiquetaDelEje, PmcChart, techoDeCarga, unDecimal } from "@/components/actividades/pmc-chart";
import type { PeriodoDeLesion } from "@/lib/lesiones/para-el-atleta";

/**
 * La gráfica de carga (QA 9-nov, B-20) con datos de ejemplo: el atleta de
 * prueba apenas tiene carga, así que la lectura se comprueba aquí.
 *  · el eje X en español («12 ago»), con el año corto al cambiar de año;
 *  · el eje Y según los datos (no un suelo fijo de 100);
 *  · la leyenda nombra lo que se dibuja (el plan, la lesión);
 *  · las cifras con coma decimal.
 */

const punto = (date: string, ctl: number, atl: number, tss = 0) => ({ date, tss, ctl, atl, tsb: ctl - atl });

function serie(desde: string, dias: number, ctl: number, atl: number) {
  const d0 = Date.UTC(+desde.slice(0, 4), +desde.slice(5, 7) - 1, +desde.slice(8, 10));
  return Array.from({ length: dias }, (_, i) => punto(new Date(d0 + i * 86_400_000).toISOString().slice(0, 10), ctl, atl, i % 3 ? 0 : 20));
}

describe("PMC: lectura del eje y la escala", () => {
  it("las fechas del eje, en español y con el año al cambiar de año", () => {
    expect(etiquetaDelEje("2026-08-12", "2026")).toBe("12 ago");
    expect(etiquetaDelEje("2027-01-08", "2026")).toBe("8 ene ’27");
  });

  it("el techo de la carga sale de los datos, con suelo de 25", () => {
    expect(techoDeCarga(4.3)).toBe(25);
    expect(techoDeCarga(80)).toBe(96);
    expect(techoDeCarga(0)).toBe(25);
  });

  it("un decimal con coma", () => {
    expect(unDecimal(4.27)).toBe("4,3");
    expect(unDecimal(-2.95)).toBe("-3,0");
  });
});

describe("PMC: lo que pinta", () => {
  const historico = serie("2026-08-12", 90, 4.3, 1.3);
  const prevision = serie("2026-11-10", 20, 5, 2);
  const lesion: PeriodoDeLesion = {
    injuryId: "l1",
    zona: "Rodilla",
    etapa: "aguda",
    etapaEnPalabras: "Aguda",
    desde: "2026-09-01",
    hasta: "2026-09-20",
  } as unknown as PeriodoDeLesion;
  const html = renderToStaticMarkup(
    createElement(PmcChart, { points: historico, forecast: prevision, lesiones: [lesion] }),
  );

  it("el eje X no lleva el «MM-DD» crudo", () => {
    expect(html).not.toMatch(/>\d{2}-\d{2}</);
    expect(html).toMatch(/>\d{1,2} (ago|sept?|oct|nov|dic)</);
  });

  it("la leyenda nombra el plan y la lesión, y las cifras van con coma", () => {
    expect(html).toContain("Plan");
    expect(html).toContain("Lesión");
    expect(html).toContain("4,3");
    expect(html).not.toMatch(/(CTL|ATL|>) ?4\.3/);
  });

  it("con una carga de 4 el eje no llega a 100", () => {
    expect(html).not.toMatch(/>100</);
    expect(html).toMatch(/>20</);
  });
});
