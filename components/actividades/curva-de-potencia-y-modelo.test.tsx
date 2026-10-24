import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/**
 * La curva de potencia de /analitica separa los tres «sin curva» —error, sin
 * salidas, sin potencia— que antes salían todos como «Aún no hay datos
 * suficientes», y con datos pinta la curva, su pie y el modelo.
 *
 * Las gráficas se sustituyen por una marca: aquí se comprueba SI se dibujan y
 * con qué, no cómo.
 */
vi.mock("@/components/actividades/mmp-curve-chart", () => ({
  MmpCurveChart: ({ current, previous }: { current: unknown[]; previous?: unknown[] }) =>
    createElement("div", { "data-curva": `${current.length}+${previous?.length ?? 0}` }),
}));
vi.mock("@/components/actividades/power-duration-curve", () => ({
  PowerDurationCurve: ({ currentFtp }: { currentFtp: number | null }) =>
    createElement("div", { "data-modelo": String(currentFtp) }),
}));

import { CurvaDePotenciaYModelo } from "@/components/actividades/curva-de-potencia-y-modelo";
import type { CurvaDePotencia, LecturaCurvaDePotencia } from "@/lib/actividades/curva-de-potencia";
import { STANDARD_WINDOWS_S } from "@/lib/actividades/mmp";

function curva(vatios: number, extra: Partial<CurvaDePotencia> = {}): CurvaDePotencia {
  return {
    puntos: STANDARD_WINDOWS_S.map((s) => ({
      duration_s: s,
      max_watts: vatios,
      achieved_in_activity_id: vatios ? "r1" : null,
      achieved_at: vatios ? "2026-09-20T08:00:00+00:00" : null,
      degraded: false,
    })),
    salidas: 5,
    conPotencia: 3,
    primera: "2026-08-01",
    ...extra,
  };
}

const pintar = (lectura: LecturaCurvaDePotencia, compare = false) =>
  renderToStaticMarkup(
    createElement(CurvaDePotenciaYModelo, {
      lectura,
      dias: 90,
      ftpVigente: 250,
      compare,
      compareToggleHref: "/analitica?compare=true",
    }),
  );

const N = STANDARD_WINDOWS_S.length;

describe("CurvaDePotenciaYModelo", () => {
  it("error de lectura: lo dice, sin curva, sin modelo y sin comparación", () => {
    const html = pintar({ ok: false, error: "statement timeout" });
    expect(html).toContain('role="alert"');
    expect(html).toContain("No se pudieron leer tus salidas.");
    expect(html).not.toContain("data-curva");
    expect(html).not.toContain("data-modelo");
    expect(html).not.toContain("periodo anterior");
    expect(html).not.toContain("Aún no hay datos");
  });

  it("sin salidas de ciclismo", () => {
    const html = pintar({ ok: true, actual: curva(0, { salidas: 0, conPotencia: 0, primera: null }), anterior: null });
    expect(html).toContain("Sin salidas de ciclismo en los últimos 90 días.");
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain("data-curva");
    expect(html).not.toContain("data-modelo");
  });

  it("salidas, pero ninguna con potencia", () => {
    const html = pintar({ ok: true, actual: curva(0, { salidas: 4, conPotencia: 0, primera: null }), anterior: null });
    expect(html).toContain("4 salidas de ciclismo en los últimos 90 días, ninguna con potencia.");
    expect(html).not.toContain("data-curva");
    expect(html).not.toContain("data-modelo");
  });

  it("una salida sin potencia, en singular", () => {
    const html = pintar({ ok: true, actual: curva(0, { salidas: 1, conPotencia: 0, primera: null }), anterior: null });
    expect(html).toContain("1 salida de ciclismo en los últimos 90 días, sin potencia.");
  });

  it("con datos: la curva, de cuántas salidas sale, y el modelo con su FTP", () => {
    const html = pintar({ ok: true, actual: curva(300), anterior: curva(280) });
    expect(html).toContain(`data-curva="${N}+0"`);
    expect(html).toContain("Últimos 90 días: 5 salidas de ciclismo, 3 con potencia.");
    expect(html).toContain('data-modelo="250"');
    expect(html).toContain("vs. periodo anterior");
    expect(html).not.toContain('role="alert"');
  });

  it("comparando: el periodo anterior entra solo si trae potencia", () => {
    expect(pintar({ ok: true, actual: curva(300), anterior: curva(280) }, true)).toContain(`data-curva="${N}+${N}"`);
    const sinPotencia = pintar({ ok: true, actual: curva(300), anterior: curva(0, { conPotencia: 0 }) }, true);
    expect(sinPotencia).toContain(`data-curva="${N}+0"`);
    expect(sinPotencia).toContain("Ocultar comparación");
  });
});
