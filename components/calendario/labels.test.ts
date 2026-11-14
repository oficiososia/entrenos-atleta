import { describe, expect, it } from "vitest";

import { diasEnPalabras } from "./labels";

describe("diasEnPalabras", () => {
  it("dice los días en orden y con «y» al final", () => {
    expect(diasEnPalabras([5, 1, 3])).toBe("Lunes, miércoles y viernes");
    expect(diasEnPalabras([3])).toBe("Miércoles");
    expect(diasEnPalabras([1, 2, 3, 4, 5, 6, 7])).toBe("Todos los días");
    expect(diasEnPalabras([])).toBe("");
  });
});
