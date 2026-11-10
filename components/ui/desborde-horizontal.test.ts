import { describe, expect, it } from "vitest";

import { FUNDIDO_MAXIMO, SIN_DESBORDE, medirDesborde } from "@/components/ui/desborde-horizontal";

describe("medirDesborde", () => {
  it("si sobra menos de 8 px no hay fundido ni flechas", () => {
    expect(medirDesborde(0, 300, 303)).toEqual(SIN_DESBORDE);
    expect(medirDesborde(0, 300, 300)).toEqual(SIN_DESBORDE);
  });

  it("el fundido es proporcional a lo que queda por ver, hasta 44", () => {
    const d = medirDesborde(0, 300, 320);
    expect(d.fundidoIzq).toBe(0);
    expect(d.fundidoDer).toBe(20);
    expect(d.antes).toBe(false);
    expect(d.despues).toBe(true);
    expect(medirDesborde(0, 300, 600).fundidoDer).toBe(FUNDIDO_MAXIMO);
  });

  it("en medio hay fundido a los dos lados; al final, solo a la izquierda", () => {
    expect(medirDesborde(100, 300, 600)).toEqual({ fundidoIzq: 44, fundidoDer: 44, antes: true, despues: true });
    expect(medirDesborde(300, 300, 600)).toEqual({ fundidoIzq: 44, fundidoDer: 0, antes: true, despues: false });
  });

  it("la flecha no sale si a ese lado quedan pocos px", () => {
    const d = medirDesborde(295, 300, 600);
    expect(d.despues).toBe(false);
    expect(d.fundidoDer).toBe(5);
  });
});
