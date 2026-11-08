import { describe, expect, it } from "vitest";

import { avisoQueToca, cerradoHacePoco, conCerrado, leerCerrados, leerVisitas, ordenarAvisos, PAUSA_MS } from "./avisos";

const AHORA = Date.UTC(2026, 9, 25, 10);
const HORA = 60 * 60 * 1000;

describe("avisoQueToca", () => {
  it("sin pendientes, ninguno", () => {
    expect(avisoQueToca([], {}, AHORA)).toBeNull();
  });

  it("de los pendientes, el más importante: la disponibilidad antes que el reloj", () => {
    expect(avisoQueToca(["reloj", "disponibilidad"], {}, AHORA)).toBe("disponibilidad");
    expect(avisoQueToca(["reloj"], {}, AHORA)).toBe("reloj");
  });

  it("si cerró el primero hace menos de 3 días, toca el siguiente", () => {
    const cerrados = { disponibilidad: AHORA - 2 * 24 * HORA };
    expect(avisoQueToca(["disponibilidad", "reloj"], cerrados, AHORA)).toBe("reloj");
  });

  it("si los cerró todos hace poco, ninguno", () => {
    const cerrados = { disponibilidad: AHORA - HORA, reloj: AHORA - 10 * HORA };
    expect(avisoQueToca(["disponibilidad", "reloj"], cerrados, AHORA)).toBeNull();
  });

  it("pasados 3 días vuelve a salir, si sigue pendiente", () => {
    const cerrados = { disponibilidad: AHORA - PAUSA_MS };
    expect(avisoQueToca(["disponibilidad"], cerrados, AHORA)).toBe("disponibilidad");
  });

  it("un aviso cerrado que ya no está pendiente no cuenta", () => {
    expect(avisoQueToca(["reloj"], { disponibilidad: AHORA - PAUSA_MS * 10 }, AHORA)).toBe("reloj");
  });
});

describe("cerradoHacePoco", () => {
  it("justo antes de los 3 días, sí; justo en los 3 días, no", () => {
    expect(cerradoHacePoco("reloj", { reloj: AHORA - PAUSA_MS + 1 }, AHORA)).toBe(true);
    expect(cerradoHacePoco("reloj", { reloj: AHORA - PAUSA_MS }, AHORA)).toBe(false);
  });

  it("una marca del futuro (reloj adelantado) no lo calla", () => {
    expect(cerradoHacePoco("reloj", { reloj: AHORA + 365 * 24 * HORA }, AHORA)).toBe(false);
  });
});

describe("leerCerrados", () => {
  it("lee lo que guardó conCerrado", () => {
    const guardado = JSON.stringify(conCerrado({ reloj: 1 }, "disponibilidad", AHORA));
    expect(leerCerrados(guardado)).toEqual({ reloj: 1, disponibilidad: AHORA });
  });

  it("lo que no entiende lo ignora sin lanzar", () => {
    expect(leerCerrados(null)).toEqual({});
    expect(leerCerrados("{roto")).toEqual({});
    expect(leerCerrados("[1,2]")).toEqual({});
    expect(leerCerrados('{"reloj":"ayer","otro":5,"disponibilidad":7}')).toEqual({ disponibilidad: 7 });
  });
});

describe("ordenarAvisos", () => {
  it("ordena por importancia y quita repetidos", () => {
    expect(ordenarAvisos(["reloj", "disponibilidad", "reloj"])).toEqual(["disponibilidad", "reloj"]);
  });
});

describe("la primera visita no avisa sola (M-06)", () => {
  it("con 1 visita, ninguno; con 2, el que toque", () => {
    expect(avisoQueToca(["reloj"], {}, AHORA, 1)).toBeNull();
    expect(avisoQueToca(["reloj"], {}, AHORA, 2)).toBe("reloj");
  });
  it("leerVisitas: basura es 0", () => {
    expect(leerVisitas(null)).toBe(0);
    expect(leerVisitas("x")).toBe(0);
    expect(leerVisitas("3")).toBe(3);
  });
});
