import { describe, expect, it } from "vitest";

import { limiteEnMemoria } from "./limite-en-memoria";

describe("limiteEnMemoria", () => {
  it("deja hasta el máximo en la ventana y luego no", () => {
    const l = limiteEnMemoria(3, 60_000);
    expect([1, 2, 3, 4].map((i) => l.permitir("a", i))).toEqual([true, true, true, false]);
  });
  it("cada clave lleva su cuenta", () => {
    const l = limiteEnMemoria(1, 60_000);
    expect(l.permitir("a", 0)).toBe(true);
    expect(l.permitir("b", 0)).toBe(true);
    expect(l.permitir("a", 1)).toBe(false);
  });
  it("pasada la ventana vuelve a dejar", () => {
    const l = limiteEnMemoria(1, 1_000);
    expect(l.permitir("a", 0)).toBe(true);
    expect(l.permitir("a", 999)).toBe(false);
    expect(l.permitir("a", 1_000)).toBe(true);
  });
  it("olvida las claves más viejas al pasar del máximo de claves", () => {
    const l = limiteEnMemoria(1, 60_000, 2);
    l.permitir("a", 0);
    l.permitir("b", 0);
    l.permitir("c", 0);
    expect(l.permitir("a", 1)).toBe(true);
  });
});
