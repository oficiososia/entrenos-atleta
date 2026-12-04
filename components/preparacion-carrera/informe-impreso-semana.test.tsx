import type { ReactElement } from "react";
import { renderToStaticMarkup as pintarConEspaciosDuros } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { cargaDeHidratos, comidaPrevia } from "@/lib/preparacion-carrera/carga-de-hidratos";
import { TEXTOS_DE_LA_CARGA } from "@/lib/preparacion-carrera/informe";
import type { InformeDeCarrera, SeccionDelInforme } from "@/lib/preparacion-carrera/modelo";
import type { PlanDelInforme } from "@/lib/preparacion-carrera/plan";
import { PARAMETROS_POR_DEFECTO, type EntradaDeLasReglas } from "@/lib/preparacion-carrera/reglas";

import FILA from "./informe-impreso.fila-con-ocultas.json";
import { InformeImpreso } from "./informe-impreso";

/*
 * LA SEMANA ANTES EN EL PLAN (mejoras 5, 6 y 9 del 4-dic), sobre la fila de las pruebas
 * (Zurich Maratón de Sevilla, 21-feb-2027; la recogida del dorsal el 19 y el 20 en FIBES):
 *   · la recogida del dorsal, en su día del calendario, con su enlace al mapa; leída de la
 *     logística (que la sigue teniendo);
 *   · la carga comida a comida: «Equivale, por ejemplo, a» con cada ración con su peso;
 *   · la lista de material con casillas para tachar (vacías en el HTML: el papel sale vacío).
 */

const pintar = (n: ReactElement) => pintarConEspaciosDuros(n).replace(/ /g, " ");

function informe(): InformeDeCarrera {
  const i = structuredClone(FILA) as unknown as InformeDeCarrera;
  i.secciones = (i.secciones as SeccionDelInforme[]).map((x) => ({ ...x, visible: true }));
  const plan = i.cifras!.plan as PlanDelInforme;
  const e: EntradaDeLasReglas = {
    distancia: "marathon",
    deporte: "run",
    fecha: "2027-02-21",
    hora_salida: "08:30",
    metros: { natacion: null, bici: null, carrera: null },
    puntos: [],
    respuestas: {},
    clima: null,
    adulto: true,
    hoy: "2026-12-01",
  };
  plan.comida_previa = comidaPrevia(220, e, PARAMETROS_POR_DEFECTO);
  plan.carga = cargaDeHidratos(220, e, PARAMETROS_POR_DEFECTO, plan.comida_previa);
  return i;
}

/** La fila del calendario de un día («D-2»), como texto. */
function filaDelCalendario(html: string, dia: string): string {
  const seccion = html.slice(html.indexOf('id="sec-dias_previos"'));
  const fila = [...seccion.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]!).find((f) => f.includes(`>${dia}<`));
  return (fila ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

describe("la recogida del dorsal, en el calendario (mejora 6)", () => {
  const html = pintar(<InformeImpreso informe={informe()} />);

  it("en sus dos días, con su horario y su sitio, leídos de la logística", () => {
    for (const dia of ["D-2", "D-1"]) {
      expect(filaDelCalendario(html, dia)).toContain("Recoge el dorsal: 10:00–20:00, en FIBES, Palacio de Exposiciones y Congresos.");
    }
    expect(filaDelCalendario(html, "D-7")).not.toContain("dorsal");
  });

  it("con su enlace al mapa (la dirección publicada, la misma que en Logística)", () => {
    const seccion = html.slice(html.indexOf('id="sec-dias_previos"'), html.indexOf("</table>", html.indexOf('id="sec-dias_previos"')));
    const dorsal = seccion.match(/<span[^>]*data-bloque="dorsal"[^>]*>[\s\S]*?<\/a><\/span>/)?.[0] ?? "";
    expect(dorsal).toMatch(/data-enlace="mapa"|href="https:\/\/www\.google\.com\/maps/);
    expect(decodeURIComponent(dorsal)).toContain("Uruñuela");
  });

  it("y sigue en Logística (un concepto, un sitio: el calendario la lee, no la mueve)", () => {
    const logistica = html.slice(html.indexOf('id="sec-logistica"'));
    expect(logistica).toContain("FIBES, Palacio de Exposiciones y Congresos");
  });
});

describe("la carga en raciones caseras (mejora 5)", () => {
  const html = pintar(<InformeImpreso informe={informe()} />);
  const carga = html.slice(html.indexOf('data-bloque="carga"'));

  it("la columna dice qué son esos gramos: «Equivale, por ejemplo, a»", () => {
    expect(carga).toContain(`>${TEXTOS_DE_LA_CARGA.columna_ejemplos}</th>`);
    expect(carga.slice(0, carga.indexOf("</table>"))).not.toContain(">Por ejemplo</th>");
  });

  it("cada idea con el peso de cada ración y los hidratos que suma", () => {
    const tabla = carga.slice(0, carga.indexOf("</table>")).replace(/<[^>]+>/g, "");
    expect(tabla).toMatch(/un plátano mediano \(115 g\)/);
    expect(tabla).toMatch(/g de arroz blanco \(peso en crudo\)/);
    expect(tabla).toMatch(/: ≈ \d+ g de hidratos/);
    // «≈ … g de hidratos» no se parte de línea; desde la 2.ª idea, «o» delante.
    expect(carga).toMatch(/<span style="display:inline;white-space:nowrap">≈ \d+ g de hidratos<\/span>/);
    expect(tabla).toMatch(/o \w+ /);
  });

  it("desde el calendario, «Empieza la carga» lleva a la tabla comida a comida", () => {
    expect(html).toContain('id="carga-comida-a-comida"');
    expect(html).toMatch(/Empieza la carga de hidratos[^<]*<a href="#carga-comida-a-comida">Comida a comida<\/a>/);
  });
});

describe("el material, para tachar (mejora 9)", () => {
  const html = pintar(<InformeImpreso informe={informe()} />);
  const material = html.slice(html.indexOf('id="sec-material"'));

  it("cada cosa con su casilla, vacía (el papel sale para marcar a mano)", () => {
    const lista = material.slice(0, material.indexOf("</table>"));
    expect(lista).toContain('data-bloque="material-para-tachar"');
    // dorsal, documento, desayuno · ropa, zapatillas, reloj, hidratos, antirrozaduras · ropa seca
    expect(lista.match(/type="checkbox"/g)).toHaveLength(9);
    expect(lista).not.toMatch(/checked/);
    expect(lista).toContain("Dorsal e imperdibles");
  });

  it("sin informe (`id`), la lista de siempre para marcar a mano, sin casillas", () => {
    const sinId = { ...informe(), id: "" } as InformeDeCarrera;
    const otro = pintar(<InformeImpreso informe={sinId} />);
    const m = otro.slice(otro.indexOf('id="sec-material"'));
    expect(m.slice(0, m.indexOf("</table>"))).not.toMatch(/type="checkbox"/);
    expect(m).toContain("Dorsal e imperdibles");
  });
});
