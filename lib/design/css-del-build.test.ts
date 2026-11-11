/**
 * El guardián del CSS del build: lo que declara `globals.css` tiene que estar
 * en lo compilado. El caso real (11-nov-2026): producción sirvió un
 * `globals.css` viejo sin `--radio-*`, `--control-*`, `.concentrica` ni `.diana`.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { declaradoEnGlobals, faltanEnElBuild } from "./css-del-build.mjs";

const GLOBALS = `
@import "tailwindcss";
/* --comentada: 1px; .fantasma {} */
:root {
  --radio-pildora: 999px;
  --control-chip: 40px;
}
@theme inline {
  --color-bg: var(--color-bg);
  --radius-md: 8px;
}
@layer components {
  .concentrica { --radio-interior: 9px; border-radius: 0.5rem; }
  .diana::after { content: ""; }
}
@media (max-width: 767px) { .vidrio-pastilla, .rotulo:hover { color: red; } }
`;

describe("declaradoEnGlobals", () => {
  it("recoge las variables y clases de la app, sin @theme ni comentarios", () => {
    const d = declaradoEnGlobals(GLOBALS);
    expect(d.variables).toEqual(["--control-chip", "--radio-interior", "--radio-pildora"]);
    expect(d.clases).toEqual(["concentrica", "diana", "rotulo", "vidrio-pastilla"]);
  });

  it("encuentra la escala de radios en el globals.css real", () => {
    const d = declaradoEnGlobals(readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8"));
    for (const v of ["--radio-pildora", "--radio-control", "--radio-tarjeta", "--control-chip", "--control-alto"]) {
      expect(d.variables).toContain(v);
    }
    expect(d.clases).toEqual(expect.arrayContaining(["concentrica", "diana", "vidrio-pastilla"]));
  });
});

describe("faltanEnElBuild", () => {
  const d = declaradoEnGlobals(GLOBALS);

  it("no se queja de un build completo (minificado)", () => {
    const build =
      ":root{--radio-pildora:999px;--control-chip:40px}@layer components{.concentrica{--radio-interior:9px}.diana:after{content:\"\"}}.vidrio-pastilla,.rotulo:hover{color:red}";
    expect(faltanEnElBuild(d, build)).toEqual([]);
  });

  it("señala lo que falta, como en el despliegue de 1623ef5", () => {
    const viejo = ":root{--color-bg:#fff}.vidrio-pastilla{border-radius:999px}.rotulo{}.diana-falsa{}";
    expect(faltanEnElBuild(d, viejo)).toEqual([
      "--control-chip",
      "--radio-interior",
      "--radio-pildora",
      ".concentrica",
      ".diana",
    ]);
  });
});
