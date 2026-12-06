import { describe, expect, it } from "vitest";

import { CASILLA_DETALLE, casillaClassName } from "./casilla";

/*
 * (6-dic) La segunda línea de un chip MARCADO era gris oscuro sobre negro: el chip fija
 * `--casilla-detalle` según su estado y el detalle lo usa (nunca `--color-fg-muted` a mano).
 */
describe("el detalle dentro del chip", () => {
  it("la marcada da un detalle claro sobre su fondo; la libre, el gris de siempre", () => {
    expect(casillaClassName(true)).toContain("[--casilla-detalle:color-mix(in_srgb,var(--color-brand-fg)_80%,var(--color-brand-solid))]");
    expect(casillaClassName(false)).toContain("[--casilla-detalle:var(--color-fg-muted)]");
    expect(CASILLA_DETALLE).toContain("var(--casilla-detalle)");
    expect(CASILLA_DETALLE).not.toContain("fg-muted");
  });

  it("contraste AA del detalle marcado (Papel al 80 % sobre Noche, en claro; al revés en oscuro)", () => {
    const lum = (hex: string) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
    };
    const mezcla = (a: string, b: string, t: number) =>
      "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, "0")).join("");
    const ratio = (x: string, y: string) => {
      const [l1, l2] = [lum(x), lum(y)].sort((m, n) => n - m);
      return (l1! + 0.05) / (l2! + 0.05);
    };
    // globals.css: --color-brand-fg / --color-brand-solid en claro (#f7f5f0 / #121a26) y en oscuro (#121a26 / #f2efe8).
    expect(ratio(mezcla("#f7f5f0", "#121a26", 0.8), "#121a26")).toBeGreaterThan(4.5);
    expect(ratio(mezcla("#121a26", "#f2efe8", 0.8), "#f2efe8")).toBeGreaterThan(4.5);
  });
});
