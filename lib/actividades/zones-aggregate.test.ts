import { describe, expect, it } from "vitest";

import { pickDefaultTimeframe } from "./zones-aggregate";

/**
 * `pickDefaultTimeframe` decide el periodo por defecto de "Tiempo en zonas"
 * cuando el atleta no ha elegido ninguno. El bug que motiva esto: un atleta
 * cuya última actividad tiene, p.ej., 40 días, abría la pantalla en 30d por
 * defecto y la veía vacía aunque 90d sí tuviera datos.
 */
describe("pickDefaultTimeframe", () => {
  const now = new Date("2026-08-01T12:00:00Z");

  it("sin actividad nunca (null) cae en Todo — ningún periodo corto va a encontrar nada", () => {
    expect(pickDefaultTimeframe(null, now)).toBe(9999);
  });

  it("fecha inválida se trata como si no hubiera actividad", () => {
    expect(pickDefaultTimeframe("no-es-una-fecha", now)).toBe(9999);
  });

  it("actividad de hoy → 7d", () => {
    expect(pickDefaultTimeframe("2026-08-01T08:00:00Z", now)).toBe(7);
  });

  it("actividad justo en el borde de 7 días → todavía 7d", () => {
    expect(pickDefaultTimeframe("2026-07-25T12:00:00Z", now)).toBe(7);
  });

  it("actividad a 8 días → sube a 30d, el primer rango que la contiene", () => {
    expect(pickDefaultTimeframe("2026-07-24T12:00:00Z", now)).toBe(30);
  });

  it("actividad justo en el borde de 30 días → todavía 30d", () => {
    expect(pickDefaultTimeframe("2026-07-02T12:00:00Z", now)).toBe(30);
  });

  it("actividad a 31 días → sube a 90d", () => {
    expect(pickDefaultTimeframe("2026-07-01T12:00:00Z", now)).toBe(90);
  });

  it("el caso real que motivó el fix: última actividad de junio, hoy agosto → 90d, no 30d", () => {
    // ~46 días desde el 16 de junio hasta el 1 de agosto.
    expect(pickDefaultTimeframe("2026-06-16T12:00:00Z", now)).toBe(90);
  });

  it("actividad justo en el borde de 90 días → todavía 90d", () => {
    expect(pickDefaultTimeframe("2026-05-03T12:00:00Z", now)).toBe(90);
  });

  it("actividad a 91+ días → cae a Todo", () => {
    expect(pickDefaultTimeframe("2026-05-01T12:00:00Z", now)).toBe(9999);
  });

  it("usa `new Date()` real si no se pasa `now` — no revienta", () => {
    expect(() => pickDefaultTimeframe(null)).not.toThrow();
    expect(() => pickDefaultTimeframe(new Date().toISOString())).not.toThrow();
  });
});
