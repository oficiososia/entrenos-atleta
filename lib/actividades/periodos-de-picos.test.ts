import { describe, expect, it } from "vitest";

import { leerPeriodoDePicos, leyendaDePicos, rangoDePicos } from "./periodos-de-picos";

describe("periodos de las curvas de picos del atleta", () => {
  const HOY = "2026-10-24";

  it("el histórico no tiene límite; 90 días incluye hoy; la temporada empieza en el corte", () => {
    expect(rangoDePicos("todo", HOY)).toEqual({ periodo: "todo", desde: null, hasta: HOY });
    expect(rangoDePicos("90d", HOY)).toEqual({ periodo: "90d", desde: "2026-07-27", hasta: HOY });
    // Corte del 1 de noviembre: el 24-oct aún es la temporada 25/26.
    expect(rangoDePicos("temporada", HOY).desde).toBe("2025-11-01");
    expect(rangoDePicos("temporada", "2026-11-02").desde).toBe("2026-11-01");
  });

  it("lo que no se entiende en la URL es el histórico", () => {
    expect(leerPeriodoDePicos(undefined)).toBe("todo");
    expect(leerPeriodoDePicos("xyz")).toBe("todo");
    expect(leerPeriodoDePicos(["90d"])).toBe("90d");
    expect(leerPeriodoDePicos("temporada")).toBe("temporada");
  });

  it("la leyenda del histórico arranca en la primera sesión con dato", () => {
    expect(leyendaDePicos(rangoDePicos("todo", HOY), "2024-11-01")).toBe("Mejor histórico · 1 nov 2024 – 24 oct 2026");
    expect(leyendaDePicos(rangoDePicos("todo", HOY), null)).toBe("Mejor histórico");
  });
});
