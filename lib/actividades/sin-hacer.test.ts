import { describe, expect, it } from "vitest";

import { hrefDeLaSesionSinHacer, noConstaQueLaHiciera } from "./sin-hacer";

const ID = "00000000-0000-4000-8000-000000000101";

describe("hrefDeLaSesionSinHacer", () => {
  it("lleva el día y la asignación en la ruta", () => {
    expect(hrefDeLaSesionSinHacer("2026-12-19", ID)).toBe(`/actividades/sin-hacer/2026-12-19/${ID}`);
  });

  it("dice de dónde se vino con ?desde=, como la ficha de la sesión", () => {
    expect(hrefDeLaSesionSinHacer("2026-12-19", ID, { desde: "hoy" })).toBe(`/actividades/sin-hacer/2026-12-19/${ID}?desde=hoy`);
    expect(hrefDeLaSesionSinHacer("2026-12-19", ID, { desde: null })).toBe(`/actividades/sin-hacer/2026-12-19/${ID}`);
  });
});

describe("noConstaQueLaHiciera", () => {
  it("solo la planificada que quedó «no realizada»", () => {
    expect(noConstaQueLaHiciera({ status: "planned", cumplimiento: "missed" })).toBe(true);
  });

  it("una omitida no: eso lo dijo el atleta", () => {
    expect(noConstaQueLaHiciera({ status: "skipped", cumplimiento: "missed" })).toBe(false);
  });

  it("ni la pendiente, ni la hecha, ni la que no tiene datos de ese día", () => {
    expect(noConstaQueLaHiciera({ status: "planned", cumplimiento: "pending" })).toBe(false);
    expect(noConstaQueLaHiciera({ status: "completed", cumplimiento: "hecho" })).toBe(false);
    expect(noConstaQueLaHiciera({ status: "planned", cumplimiento: "sin-dato" })).toBe(false);
  });
});
