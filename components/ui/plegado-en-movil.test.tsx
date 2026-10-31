import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AutoIntervalsList } from "@/components/actividades/auto-intervals-list";
import { DetalleDelRecorrido } from "@/components/actividades/detalle-del-recorrido";
import { PlegadoEnMovil, TOPE_PLEGADO } from "@/components/ui/plegado-en-movil";
import type { DetalleCompleto } from "@/lib/actividades/detalle-queries";
import type { AutoInterval } from "@/lib/actividades/intervals-detect";
import type { Tramo } from "@/lib/actividades/parciales";

/**
 * El plegado de las listas largas en el móvil (parciales, vueltas, largos,
 * intervalos). Lo que se comprueba es lo que sale en el HTML del servidor:
 * con más de 8 filas, envuelto en la clase que esconde de la 9.ª en adelante
 * por debajo de 640 px y con su botón «Ver N …» (plegado: `aria-expanded`
 * false); con 8 o menos, ni envoltorio ni botón. Que la clase esconda de
 * verdad es cosa de Tailwind y del navegador, no de este test.
 */

const CLASE = "max-sm:[&amp;_tbody&gt;tr:nth-child(n+9)]:hidden";

function tabla(n: number) {
  return createElement(
    "table",
    null,
    createElement(
      "tbody",
      null,
      Array.from({ length: n }, (_, i) => createElement("tr", { key: i }, createElement("td", null, i + 1))),
    ),
  );
}

describe("PlegadoEnMovil", () => {
  it("con más filas que el tope, plegada y con el botón que dice cuántas", () => {
    const html = renderToStaticMarkup(
      createElement(PlegadoEnMovil, { filas: 12, cuantas: "12 vueltas" }, tabla(12)),
    );
    expect(html).toContain(CLASE);
    expect(html).toContain(">Ver 12 vueltas<");
    expect(html).toContain('aria-expanded="false"');
    // El botón apunta a lo que pliega, y no existe a la vista desde 640.
    const id = /<div id="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`aria-controls="${id}"`);
    expect(html).toContain("sm:hidden");
    // Todas las filas van en el HTML: lo que se esconde lo esconde CSS.
    expect(html.match(/<tr>/g)).toHaveLength(12);
  });

  it(`con ${TOPE_PLEGADO} filas o menos, tal cual: ni envoltorio ni botón`, () => {
    const html = renderToStaticMarkup(
      createElement(PlegadoEnMovil, { filas: TOPE_PLEGADO, cuantas: "8 vueltas" }, tabla(TOPE_PLEGADO)),
    );
    expect(html).not.toContain("<button");
    expect(html).not.toContain("nth-child");
    expect(html.startsWith("<table>")).toBe(true);
  });
});

function tramo(n: number): Tramo {
  return {
    n,
    desde_m: null,
    distancia_m: 1000,
    tiempo_s: 240,
    velocidad_ms: 4.1,
    fc: 150,
    vatios: null,
    cadencia: null,
    desnivel_m: null,
    subida_m: 3,
  };
}

function conVueltas(n: number): DetalleCompleto {
  return {
    detalle: {
      traza: null,
      altitud: null,
      parciales: null,
      vueltas: Array.from({ length: n }, (_, i) => tramo(i + 1)),
      largos: null,
      piscina_m: null,
    } as unknown as DetalleCompleto["detalle"],
    marcas: { distancia: [], potencia: [] },
    clima: null,
  };
}

describe("el detalle del recorrido en el móvil", () => {
  it("40 vueltas: plegadas, con «Ver 40 vueltas», y el «#» fijo al scrollear de lado", () => {
    const html = renderToStaticMarkup(
      createElement(DetalleDelRecorrido, { datos: conVueltas(40), disciplina: "carrera" }),
    );
    expect(html).toContain(">Ver 40 vueltas<");
    expect(html).toContain(CLASE);
    expect(html).toContain("sticky left-0");
  });

  it("6 vueltas: sin plegar ni botón", () => {
    const html = renderToStaticMarkup(
      createElement(DetalleDelRecorrido, { datos: conVueltas(6), disciplina: "carrera" }),
    );
    expect(html).not.toContain("Ver 6 vueltas");
    expect(html).not.toContain("nth-child");
  });
});

describe("los intervalos detectados en el móvil", () => {
  const intervalo = (i: number): AutoInterval => ({
    start_s: i * 300,
    end_s: i * 300 + 120,
    duration_s: 120,
    mean_watts: 280,
    mean_hr: 160,
    mean_pace_s_per_km: null,
    zone: 4,
    basis: "power",
  });

  it("10 intervalos: plegados con «Ver 10 intervalos»", () => {
    const html = renderToStaticMarkup(
      createElement(AutoIntervalsList, {
        intervals: Array.from({ length: 10 }, (_, i) => intervalo(i)),
        discipline: "ciclismo",
      }),
    );
    expect(html).toContain(">Ver 10 intervalos<");
    expect(html).toContain("max-sm:[&amp;_ul&gt;li:nth-child(n+9)]:hidden");
  });

  it("3 intervalos: tal cual", () => {
    const html = renderToStaticMarkup(
      createElement(AutoIntervalsList, {
        intervals: Array.from({ length: 3 }, (_, i) => intervalo(i)),
        discipline: "ciclismo",
      }),
    );
    expect(html).not.toContain("<button");
  });
});
