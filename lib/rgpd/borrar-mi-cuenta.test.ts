import { describe, expect, it } from "vitest";

import { PALABRA_DE_CONFIRMACION, confirmacionValida } from "./borrar-mi-cuenta";

describe("la confirmación de «Borrar mi cuenta»", () => {
  it("vale la palabra exacta, sin mirar los espacios de los lados", () => {
    expect(PALABRA_DE_CONFIRMACION).toBe("BORRAR");
    expect(confirmacionValida("BORRAR")).toBe(true);
    expect(confirmacionValida("  BORRAR ")).toBe(true);
  });

  it("no vale otra cosa", () => {
    for (const t of ["", "borrar", "Borrar", "borra", "BORRAR YA", "B O R R A R", null, undefined, 1]) {
      expect(confirmacionValida(t)).toBe(false);
    }
  });
});
