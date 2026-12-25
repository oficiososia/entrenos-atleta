import { describe, expect, it } from "vitest";

import { fechaConAno, fechaCorta, fechaLarga, fmtDistancia, fmtDuracion, fmtKm, fmtRitmo, fmtTiempo } from "./formatos";

describe("cómo escribe Analítica sus cifras", () => {
  it("duraciones y distancias de las curvas", () => {
    expect(fmtDuracion(5)).toBe("5 s");
    expect(fmtDuracion(1200)).toBe("20 min");
    expect(fmtDuracion(3600)).toBe("1 h");
    expect(fmtDistancia(400)).toBe("400 m");
    expect(fmtDistancia(5000)).toBe("5 km");
    expect(fmtDistancia(21097)).toBe("21,1 km");
  });

  it("tiempos y ritmos", () => {
    expect(fmtTiempo(1308)).toBe("21:48");
    expect(fmtTiempo(4865)).toBe("1:21:05");
    expect(fmtRitmo(1308, 5000)).toBe("4:22");
    expect(fmtKm(62_400)).toBe("62,4 km");
    expect(fmtKm(800)).toBe("800 m");
    expect(fmtKm(0)).toBe("");
  });

  it("fechas sin punto de abreviatura", () => {
    expect(fechaCorta("2026-11-27")).toBe("27 nov");
    expect(fechaLarga("2026-12-14T08:00:00")).toBe("14 de diciembre");
    expect(fechaConAno("2026-11-27")).toBe("27 nov 2026");
  });
});
