import { describe, expect, it } from "vitest";

import { codigoTecleado, normalizarCodigo } from "./codigo";

describe("normalizarCodigo", () => {
  it("pasa a minúsculas y quita guiones y espacios", () => {
    expect(normalizarCodigo("  ZZZZ-0000 ")).toBe("zzzz0000");
  });
  it("corta a 32", () => {
    expect(normalizarCodigo("a".repeat(50))).toHaveLength(32);
  });
  it("solo símbolos queda vacío", () => {
    expect(normalizarCodigo("--- ")).toBe("");
  });
});

describe("codigoTecleado", () => {
  it("conserva mayúsculas y guion para devolverlo al campo", () => {
    expect(codigoTecleado(" ZZZZ-0000 ")).toBe("ZZZZ-0000");
  });
});
