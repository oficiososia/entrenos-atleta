import { describe, expect, it } from "vitest";

import { conDosPuntos } from "./ritmo";

describe("conDosPuntos", () => {
  it("pone los dos puntos al tercer dígito", () => {
    expect(conDosPuntos("445")).toBe("4:45");
    expect(conDosPuntos("1030")).toBe("10:30");
  });

  it("deja lo que aún no llega a tres dígitos, con o sin dos puntos", () => {
    expect(conDosPuntos("4")).toBe("4");
    expect(conDosPuntos("44")).toBe("44");
    expect(conDosPuntos("4:")).toBe("4:");
    expect(conDosPuntos("4:5")).toBe("4:5");
  });

  it("recoloca los dos puntos al seguir escribiendo o al borrar", () => {
    expect(conDosPuntos("1:030")).toBe("10:30");
    expect(conDosPuntos("4:4")).toBe("4:4");
    expect(conDosPuntos("4:45")).toBe("4:45");
  });

  it("no deja pasar letras ni más de cuatro dígitos", () => {
    expect(conDosPuntos("4a45")).toBe("4:45");
    expect(conDosPuntos("12:345")).toBe("12:34");
  });
});
