import { describe, expect, it } from "vitest";

import { deriveIntervalsIcuStatus } from "./status";

/**
 * `deriveIntervalsIcuStatus` es el único cálculo real de este módulo — el
 * resto es lectura a Supabase. Cubre los bordes del valor crudo de
 * `athletes.intervals_icu_athlete_id`.
 */
describe("deriveIntervalsIcuStatus", () => {
  it("null → pendiente (columna vacía)", () => {
    expect(deriveIntervalsIcuStatus(null)).toEqual({ configured: false });
  });

  it("undefined → pendiente (sin atleta autenticado)", () => {
    expect(deriveIntervalsIcuStatus(undefined)).toEqual({ configured: false });
  });

  it("cadena vacía → pendiente", () => {
    expect(deriveIntervalsIcuStatus("")).toEqual({ configured: false });
  });

  it("solo espacios → pendiente (no cuela un blanco como configurado)", () => {
    expect(deriveIntervalsIcuStatus("   ")).toEqual({ configured: false });
  });

  it("un id real → configurado", () => {
    expect(deriveIntervalsIcuStatus("i12345")).toEqual({ configured: true });
  });

  it("un id con espacios alrededor → configurado (se ignoran, no son el id)", () => {
    expect(deriveIntervalsIcuStatus("  i12345  ")).toEqual({
      configured: true,
    });
  });
});
