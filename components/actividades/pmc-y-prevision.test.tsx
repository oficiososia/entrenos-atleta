import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/**
 * La PMC de /actividades ante una previsión que no se pudo leer. Antes la página
 * recibía solo `historical` y `forecast`: un fallo de lo puesto dibujaba la
 * curva sin previsión en silencio, y uno de la carga, «Sin datos de carga»
 * (que no es lo mismo que no haberlos podido leer).
 *
 * `PmcChart` se sustituye por una marca: aquí se comprueba SI se dibuja y con
 * qué, no cómo.
 */
vi.mock("@/components/actividades/pmc-chart", () => ({
  PmcChart: ({ points, forecast }: { points: unknown[]; forecast?: unknown[] }) =>
    createElement("div", { "data-curva": `${points.length}+${forecast?.length ?? 0}` }),
}));

import { PmcYPrevision } from "@/components/actividades/pmc-y-prevision";
import type { PmcConPrevision } from "@/lib/actividades/metrics-sql";

const punto = (date: string) => ({ date, tss: 50, ctl: 40, atl: 45, tsb: -5 });
const pintar = (pmc: PmcConPrevision) => renderToStaticMarkup(createElement(PmcYPrevision, { pmc }));

describe("PmcYPrevision", () => {
  it("ok: la curva con su previsión, sin etiqueta", () => {
    const html = pintar({ estado: "ok", historical: [punto("2026-10-15")], forecast: [punto("2026-10-16")] });
    expect(html).toContain('data-curva="1+1"');
    expect(html).not.toContain("no disponible");
  });

  it("lo puesto no se pudo leer: la curva de lo real y «Previsión no disponible»", () => {
    const html = pintar({
      estado: "error",
      historical: [punto("2026-10-15")],
      forecast: [],
      mensaje: "No se pudieron leer los entrenos puestos.",
    });
    expect(html).toContain('data-curva="1+0"');
    expect(html).toContain("Previsión no disponible");
    expect(html).toContain('role="alert"');
    // Una etiqueta, no una frase que lo explique.
    expect(html).not.toContain("No se pudieron leer");
  });

  it("la carga no se pudo leer: «PMC no disponible» y sin curva (no «Sin datos de carga»)", () => {
    const html = pintar({ estado: "error", historical: [], forecast: [], mensaje: "No se pudo leer la carga del atleta." });
    expect(html).toContain("PMC no disponible");
    expect(html).not.toContain("data-curva");
  });

  it("sin ancla (sin carga real): la curva con su propio vacío, sin etiqueta", () => {
    const html = pintar({ estado: "sin_ancla", historical: [], forecast: [] });
    expect(html).toContain('data-curva="0+0"');
    expect(html).not.toContain("no disponible");
  });
});
