import { describe, expect, it } from "vitest";

import { cieloDe, momentoDelDia } from "./cielo";

const luz = { amanecerUtc: "2026-11-02T06:45:00.000Z", atardecerUtc: "2026-11-02T17:10:00.000Z" };

describe("momentoDelDia", () => {
  it("otro día (sin instante): día", () => {
    expect(momentoDelDia(null, luz)).toBe("dia");
  });
  it("media hora a cada lado del amanecer y del atardecer", () => {
    expect(momentoDelDia("2026-11-02T06:20:00.000Z", luz)).toBe("amanecer");
    expect(momentoDelDia("2026-11-02T07:14:00.000Z", luz)).toBe("amanecer");
    expect(momentoDelDia("2026-11-02T17:35:00.000Z", luz)).toBe("atardecer");
  });
  it("entre medias día; fuera, noche", () => {
    expect(momentoDelDia("2026-11-02T12:00:00.000Z", luz)).toBe("dia");
    expect(momentoDelDia("2026-11-02T05:00:00.000Z", luz)).toBe("noche");
    expect(momentoDelDia("2026-11-02T20:00:00.000Z", luz)).toBe("noche");
  });
  it("sin luz, por el deDia del proveedor", () => {
    expect(momentoDelDia("2026-11-02T20:00:00.000Z", null, false)).toBe("noche");
    expect(momentoDelDia("2026-11-02T12:00:00.000Z", null, true)).toBe("dia");
  });
});

describe("cieloDe", () => {
  it("del icono al estado", () => {
    expect(cieloDe("luna", "noche")).toEqual({ estado: "despejado", momento: "noche" });
    expect(cieloDe("llovizna", "dia").estado).toBe("lluvia");
    expect(cieloDe("nubes", "dia").estado).toBe("cubierto");
    expect(cieloDe(null, "dia").estado).toBe("nubes");
  });
});
