import { describe, expect, it } from "vitest";

import { validarFisiologia } from "./rangos-fisiologicos";

const OK = { ftpWatts: 250, thresholdPaceSPerKm: 240, cssSwimSPer100m: 90, thresholdHr: 170, maxHr: 190 };

describe("validarFisiologia", () => {
  it("lo normal pasa, y vacío también", () => {
    expect(validarFisiologia(OK)).toBeNull();
    expect(validarFisiologia({ ftpWatts: null, thresholdPaceSPerKm: null, cssSwimSPer100m: null, thresholdHr: null, maxHr: null })).toBeNull();
  });
  it("rechaza FTP 5 W y ritmo 0:10 /km (los del QA)", () => {
    expect(validarFisiologia({ ...OK, ftpWatts: 5 })).toMatch(/FTP/);
    expect(validarFisiologia({ ...OK, thresholdPaceSPerKm: 10 })).toMatch(/ritmo/);
  });
  it("rechaza umbral por encima de la máxima, y FC 250", () => {
    expect(validarFisiologia({ ...OK, thresholdHr: 250, maxHr: 90 })).toMatch(/FC/);
    expect(validarFisiologia({ ...OK, thresholdHr: 185, maxHr: 180 })).toMatch(/mayor/);
  });
  it("CSS fuera de rango", () => {
    expect(validarFisiologia({ ...OK, cssSwimSPer100m: 20 })).toMatch(/CSS/);
  });
});
