import { describe, expect, it } from "vitest";

import { GLOSARIO } from "./glosario";

describe("el glosario", () => {
  it("todo término tiene nombre, definición y fuente, y la fuente cabe en una línea", () => {
    for (const [clave, t] of Object.entries(GLOSARIO)) {
      expect(t.nombre, clave).not.toBe("");
      expect(t.definicion.length, clave).toBeGreaterThan(20);
      expect(t.fuente, clave).not.toBe("");
      expect(t.fuente.includes("\n"), clave).toBe(false);
    }
  });
});
