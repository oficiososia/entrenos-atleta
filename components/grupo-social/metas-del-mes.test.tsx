import { readFileSync } from "node:fs";
import path from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MetasDelMes } from "@/components/grupo-social/metas-del-mes";
import type { FilaMetaMes } from "@/lib/grupo-social/metas-mes";

/**
 * La tarjeta «Metas de <mes>» (fase 2): cada meta se toca para abrir su
 * historial, la conseguida lleva su pastilla y el sello de la celebración NO
 * sale en el HTML del servidor (se estampa en el cliente, una vez por
 * dispositivo). El CSS del sello respeta `prefers-reduced-motion`.
 */

const fila = (x: Partial<FilaMetaMes>): FilaMetaMes => ({
  mes: "2026-11",
  clave: "natacion",
  unidad: "km",
  modo: "auto",
  hecho: 52,
  objetivo: 50,
  record: 60,
  alcanzada: true,
  record_batido: false,
  mi_parte: 6.4,
  participantes: 6,
  ...x,
});

const html = (actual: FilaMetaMes[]) =>
  renderToStaticMarkup(createElement(MetasDelMes, { actual, cerrado: null, historial: [], hoy: "2026-11-09" }));

describe("MetasDelMes", () => {
  it("cada deporte es un botón que abre sus últimos meses; el Total tiene su «Ver los últimos meses»", () => {
    const h = html([fila({ clave: "total", unidad: "h", hecho: 200, objetivo: 240, alcanzada: false }), fila({})]);
    expect(h).toMatch(/<button[^>]*aria-label="Natación: 52 km de 50 km, récord 60 km, meta conseguida\. Ver los últimos meses"/);
    expect(h).toMatch(/>Ver los últimos meses<svg[^]*?<\/svg><\/button>/);
    expect(h).toContain("Meta conseguida");
    expect(h).toContain("Tu parte: 6,4 km");
  });

  it("el sello no se estampa en el servidor (sin hidratar no hay celebración que repetir)", () => {
    const h = html([fila({ record_batido: true })]);
    expect(h).toContain("Récord del grupo ★");
    expect(h).not.toContain("data-celebra");
    expect(h).not.toContain('role="status"');
  });

  it("sin metas no pinta nada", () => {
    expect(html([])).toBe("");
  });

  it("el CSS del sello se apaga con prefers-reduced-motion", () => {
    const css = readFileSync(path.resolve(__dirname, "metas-del-mes.module.css"), "utf8");
    const bloque = /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\n\}/.exec(css)?.[0] ?? "";
    expect(bloque).toMatch(/\.sello[\s\S]*animation: none/);
  });
});
