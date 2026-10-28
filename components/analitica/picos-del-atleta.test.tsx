import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PicosDelAtleta, fmtDistancia, fmtDuracion, fmtTiempo, type PicosDeUnPeriodoCliente } from "./picos-del-atleta";
import type { CurvaDePotencia } from "@/lib/actividades/curva-de-potencia";
import type { CurvaDeRitmo } from "@/lib/carga/picos-de-carrera";

/**
 * Las curvas de picos del atleta: por defecto el histórico solo; con otro
 * periodo, ese periodo encima del histórico; y los «sin curva» con su texto,
 * sin textos de desarrollo.
 */

const potencia = (w: number | null, salidas = 1): CurvaDePotencia => ({
  puntos: [5, 60, 1200].map((d) => ({ duration_s: d, max_watts: w ?? 0, achieved_in_activity_id: w ? "tp-1" : null, achieved_at: w ? "2026-10-01T00:00:00+00:00" : null, degraded: false })),
  salidas,
  conPotencia: w ? 1 : 0,
  primera: w ? "2026-10-01" : null,
});
const ritmo = (s: number | null, carreras = 1): CurvaDeRitmo => ({
  puntos: [1000, 5000].map((d) => ({ distancia_m: d, segundos: s ? (s * d) / 1000 : null, actividad_id: s ? "tp-2" : null, dia: s ? "2026-09-01T00:00:00+00:00" : null })),
  carreras,
  conRitmo: s ? 1 : 0,
  primera: s ? "2026-09-01" : null,
});
const periodo = (w: number | null, s: number | null): PicosDeUnPeriodoCliente => ({ potencia: potencia(w), ritmo: ritmo(s) });

const pintar = (props: Partial<Parameters<typeof PicosDelAtleta>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(PicosDelAtleta, {
      hoy: "2026-10-24",
      inicial: "todo",
      porPeriodo: { todo: periodo(320, 240), temporada: periodo(300, 250), "90d": periodo(null, null) },
      mostrarBici: true,
      mostrarCarrera: true,
      ...props,
    }),
  );

describe("PicosDelAtleta", () => {
  it("por defecto, el mejor histórico y nada encima", () => {
    const html = pintar();
    expect(html).toContain('data-testid="picos-de-potencia"');
    expect(html).toContain('data-testid="picos-de-ritmo"');
    expect(html).toContain("Mejor histórico · 1 oct 2026 – 24 oct 2026");
    expect(html.match(/data-serie="comparado"/g)).toBeNull();
    expect(html).toMatch(/id="picos-tab-todo"[^>]*aria-selected="true"/);
  });

  it("la temporada se pinta encima del histórico", () => {
    const html = pintar({ inicial: "temporada" });
    expect(html.match(/data-serie="comparado"/g)).toHaveLength(2);
    expect(html).toContain("Temporada actual");
  });

  it("sin datos en el periodo, una tarjeta de líneas «—» y ninguna gráfica", () => {
    const html = pintar({ inicial: "90d" });
    expect(html).toContain("Potencia en bici");
    expect(html).toContain("Ritmo en carrera");
    expect(html.match(/<dt/g)).toHaveLength(2);
    expect(html).not.toContain('data-testid="picos-de-potencia"');
    expect(html).not.toMatch(/persiste|intervals\.icu/);
  });

  it("sin nada en todo el histórico, ni selector de periodo", () => {
    const vacio = periodo(null, null);
    const html = pintar({ porPeriodo: { todo: vacio, temporada: vacio, "90d": vacio } });
    expect(html).not.toContain('role="tablist"');
    expect(html).not.toContain("uppercase");
  });

  it("solo la disciplina que toca", () => {
    const html = pintar({ mostrarCarrera: false });
    expect(html).toContain("Curva de potencia");
    expect(html).not.toContain("Curva de ritmo");
  });

  it("formatos", () => {
    expect(fmtDuracion(5)).toBe("5 s");
    expect(fmtDuracion(1200)).toBe("20 min");
    expect(fmtDuracion(5400)).toBe("1,5 h");
    expect(fmtDistancia(21097)).toBe("21,1 km");
    expect(fmtDistancia(400)).toBe("400 m");
    expect(fmtTiempo(4865)).toBe("1:21:05");
  });
});
