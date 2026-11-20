import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FilasPlegadas, type FilaPlegable } from "./filas-plegadas";

/** Siete filas; se ven de entrada las que se digan. */
const filas = (aLaVista: readonly number[]): FilaPlegable[] =>
  [1, 2, 3, 4, 5, 6, 7].map((n) => ({ clave: n, aLaVista: aLaVista.includes(n), fila: createElement("tr", null, createElement("td", null, `fila ${n}`)) }));

const pintar = (aLaVista: readonly number[]) => renderToStaticMarkup(createElement("table", null, createElement(FilasPlegadas, { filas: filas(aLaVista), columnas: 6 })));

describe("FilasPlegadas", () => {
  it("de entrada, solo las marcadas (en su orden) y UN control con cuántas son todas, que ocupa la fila entera", () => {
    const out = pintar([2, 4, 5]);
    expect([...out.matchAll(/fila (\d)/g)].map((m) => m[1])).toEqual(["2", "4", "5"]);
    expect(out.match(/<button/g)).toHaveLength(1);
    expect(out).toContain("Ver las 7");
    expect(out).toContain('aria-expanded="false"');
    expect(out).toContain('colSpan="6"');
  });

  it("sin filas plegadas no hay control", () => {
    const out = pintar([1, 2, 3, 4, 5, 6, 7]);
    expect([...out.matchAll(/fila (\d)/g)]).toHaveLength(7);
    expect(out).not.toContain("<button");
  });
});
