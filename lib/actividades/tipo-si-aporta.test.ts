import { describe, expect, it } from "vitest";

import { tipoSiAporta } from "./tipo-si-aporta";

describe("tipoSiAporta", () => {
  it("la disciplina a secas no se repite", () => {
    expect(tipoSiAporta("Ride", "Bici 1h30 Z2")).toBeNull();
    expect(tipoSiAporta("Run", "Rodaje 40'")).toBeNull();
    expect(tipoSiAporta("Swim", null)).toBeNull();
  });

  it("un tipo concreto sí, salvo que ya lo diga el nombre", () => {
    expect(tipoSiAporta("GravelRide", "Salida larga")).toBe("Gravel");
    expect(tipoSiAporta("TrailRun", "Trail del domingo")).toBeNull();
    expect(tipoSiAporta("WeightTraining", "Gimnasio")).toBe("Fuerza");
  });
});
